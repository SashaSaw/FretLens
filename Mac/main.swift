import Cocoa
import WebKit
import UniformTypeIdentifiers

let root = URL(fileURLWithPath: Bundle.main.object(forInfoDictionaryKey:"EngineRoot") as! String)
let library = root.appendingPathComponent("Sessions")
let fm = FileManager.default
func encode(_ value:Any) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject:value, options:.fragmentsAllowed) else { return "null" }
    return String(decoding:data,as:UTF8.self)
}

class Studio: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window:NSWindow!
    var web:WKWebView!
    let mixer=Mixer()
    var current:URL?
    var worker:Process?
    var timer:Timer?
    var cancelled=false
    var sessions:[String:URL]=[:]
    func applicationDidFinishLaunching(_ notification:Notification) {
        let bar=NSMenu()
        let appMenu=NSMenu()
        appMenu.addItem(withTitle:"Quit FretLens",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file=NSMenu(title:"File")
        file.addItem(withTitle:"Import Video…",action:#selector(pick),keyEquivalent:"o").target=self
        file.addItem(withTitle:"Export Tab…",action:#selector(save),keyEquivalent:"s").target=self
        file.addItem(withTitle:"Close Window",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit=NSMenu(title:"Edit")
        edit.addItem(withTitle:"Undo",action:#selector(undoTab),keyEquivalent:"z").target=self
        let redo=edit.addItem(withTitle:"Redo",action:#selector(redoTab),keyEquivalent:"z")
        redo.target=self
        redo.keyEquivalentModifierMask=[.command,.shift]
        edit.addItem(withTitle:"Chord Editor…",action:#selector(chordEditor),keyEquivalent:"").target=self
        edit.addItem(withTitle:"Reanalyse Tab…",action:#selector(reanalyse),keyEquivalent:"").target=self
        edit.addItem(.separator())
        for (title,key,action) in [("Cut","x","cut:"),("Copy","c","copy:"),("Paste","v","paste:"),("Select All","a","selectAll:")] {
            edit.addItem(withTitle:title,action:Selector(action),keyEquivalent:key)
        }
        for menu in [appMenu,file,edit] { let item=NSMenuItem(); bar.addItem(item); item.submenu=menu }
        NSApp.mainMenu=bar
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        config.userContentController.add(self,name:"studio")
        web=WKWebView(frame:.zero,configuration:config)
        web.navigationDelegate=self
        let screen=NSScreen.main!.visibleFrame
        window=NSWindow(contentRect:NSRect(x:0,y:0,width:min(1320,screen.width-40),height:min(870,screen.height-70)),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        window.title="FretLens"
        window.appearance=NSAppearance(named:.darkAqua)
        window.contentMinSize=NSSize(width:900,height:620)
        window.contentView=web
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        do {
            try fm.createDirectory(at:library,withIntermediateDirectories:true)
            let page=library.appendingPathComponent("studio.html")
            try Data(contentsOf:Bundle.main.url(forResource:"studio",withExtension:"html")!).write(to:page,options:.atomic)
            web.loadFileURL(page,allowingReadAccessTo:library)
        } catch { NSAlert(error:error).runModal() }
    }
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        decisionHandler(navigationAction.request.url == library.appendingPathComponent("studio.html") ? .allow : .cancel)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool { true }
    func applicationWillTerminate(_ notification:Notification){ if worker?.isRunning == true { worker?.terminate() } }
    @objc func reanalyse(){ js("if(d&&!document.querySelector('dialog[open]')) openReview()") }
    @objc func undoTab(){ js("menuEdit('undo')") }
    @objc func redoTab(){ js("menuEdit('redo')") }
    @objc func chordEditor(){ js("menuEdit('chord')") }
    func js(_ line:String){
        web.evaluateJavaScript(line){ _,error in if let e=error { NSLog("%@",e.localizedDescription) } }
    }
    func show(_ wanted:String?=nil) {
        mixer.reset()
        sessions.removeAll()
        let dirs=(try? fm.contentsOfDirectory(at:library,includingPropertiesForKeys:[.contentModificationDateKey])) ?? []
        var list=[[String:Any]]()
        for dir in dirs.sorted(by: {$0.lastPathComponent > $1.lastPathComponent}) {
            let id=dir.lastPathComponent
            guard id=="demo" || UUID(uuidString:id) != nil,
                  let bytes=try? Data(contentsOf:dir.appendingPathComponent("result.json")),
                  let result=try? JSONSerialization.jsonObject(with:bytes) as? [String:Any],
                  let title=result["title"] as? String else {continue}
            sessions[id]=dir
            let date=(try? dir.resourceValues(forKeys:[.creationDateKey]).creationDate)?.timeIntervalSince1970 ?? 0
            list.append(["id":id,"title":title,"duration":result["duration"] ?? 0,
                         "count":(result["rows"] as? [Any])?.count ?? 0,
                         "imported":date,"hasCover":fm.fileExists(atPath:dir.appendingPathComponent("cover.jpg").path)])
        }
        let file=library.appendingPathComponent("library.json")
        let state=(try? Data(contentsOf:file)).flatMap{try? JSONSerialization.jsonObject(with:$0)} ?? [:]
        current=nil
        js("catalog(\(encode(list)),\(encode(state)),\(wanted == nil ? "true" : "false"))")
        guard let id=wanted,let dir=sessions[id],let json=try? String(contentsOf:dir.appendingPathComponent("result.json"),encoding:.utf8) else {return}
        current=dir
        let cache=dir.appendingPathComponent("presentation-v1.json")
        let saved=dir.appendingPathComponent("result.json")
        let modified:(URL)->Date = { (try? $0.resourceValues(forKeys:[.contentModificationDateKey]).contentModificationDate) ?? .distantPast }
        let cached=modified(cache)>modified(saved) ? try? String(contentsOf:cache,encoding:.utf8) : nil
        let edits=(try? String(contentsOf:dir.appendingPathComponent("edits.json"),encoding:.utf8)) ?? "{}"
        js("load(\(encode(list)),\(encode(dir.lastPathComponent)),\(json),\(cached ?? "null"),\(edits))")
    }
    @objc func pick(){
        guard worker==nil else{return}
        let panel=NSOpenPanel()
        panel.allowedContentTypes=[.movie,.video]+["mkv","webm","avi"].compactMap{UTType(filenameExtension:$0)}
        panel.prompt="Analyse"
        if panel.runModal() == .OK,let url=panel.url {
            start("import",library.appendingPathComponent(UUID().uuidString),url.path)
        }
    }
    func portable(){
        guard let dir=current,worker==nil else{return}
        let panel=NSSavePanel()
        panel.nameFieldStringValue="Practice.fretlens"
        panel.allowedContentTypes=[UTType(filenameExtension:"fretlens") ?? .data]
        guard panel.runModal() == .OK,let url=panel.url else{return}
        let p=Process()
        p.executableURL=root.appendingPathComponent(".venv/bin/python")
        p.arguments=[root.appendingPathComponent("portable.py").path,dir.path,url.path]
        p.terminationHandler={ proc in DispatchQueue.main.async {
            self.worker=nil
            self.js("busy('')")
            if proc.terminationStatus==0 {NSWorkspace.shared.activateFileViewerSelecting([url])}
            else if !self.cancelled {self.js("failure('Phone export failed. Check free space and the six stems.')")}
        }}
        do {cancelled=false;try p.run();worker=p;js("busy('Preparing offline practice audio')")}
        catch {NSAlert(error:error).runModal()}
    }
    @objc func save(){
        guard let dir=current else{return}
        let panel=NSSavePanel()
        panel.nameFieldStringValue="FretLens tab.txt"
        if panel.runModal() == .OK,let url=panel.url{
            do{
                var tab=try String(contentsOf:dir.appendingPathComponent("tab.txt"),encoding:.utf8)
                if let notes=try? String(contentsOf:dir.appendingPathComponent("fingerings.txt"),encoding:.utf8){ tab+="\n\n"+notes }
                try tab.write(to:url,atomically:true,encoding:.utf8)
            }
            catch{NSAlert(error:error).runModal()}
        }
    }
    func start(_ action:String,_ folder:URL,_ arg:String) {
        guard worker==nil else{return}
        do {
            try fm.createDirectory(at:folder,withIntermediateDirectories:true)
            let preview=folder.appendingPathComponent("preview.json")
            let log=folder.appendingPathComponent(action=="preview" ? "preview.log" : "analysis.log")
            try Data().write(to:log)
            let handle=try FileHandle(forWritingTo:log)
            let p=Process()
            p.executableURL=root.appendingPathComponent(".venv/bin/python")
            p.arguments=[root.appendingPathComponent("studio.py").path,action,folder.path,arg]
            p.currentDirectoryURL=root
            p.standardOutput=handle
            p.standardError=handle
            p.terminationHandler={ proc in DispatchQueue.main.async {
                self.timer?.invalidate()
                self.worker=nil
                try? handle.close()
                self.js("busy('')")
                if action=="preview" {
                    defer { try? fm.removeItem(at:preview) }
                    if self.cancelled {return}
                    guard proc.terminationStatus==0, self.current==folder,
                          let data=try? Data(contentsOf:preview),
                          let rows=try? JSONSerialization.jsonObject(with:data) as? [[String:Any]] else {
                        let hint=arg.contains("export_path") ? "Choose a FretLens export from this session with matching pitch detections." : "Could not analyse this range. Check the guitar track and preview.log."
                        self.js("failure(\(encode(hint)))")
                        return
                    }
                    self.js("showComparison(\(encode(rows)))")
                } else if proc.terminationStatus==0 {self.show(folder.lastPathComponent)}
                else {
                    if !self.cancelled {
                        let detail=(try? String(contentsOf:log,encoding:.utf8)) ?? ""
                        self.js("failure(\(encode(String(detail.suffix(550)))))")
                    }
                    if action=="import" {try? fm.removeItem(at:folder)}
                }
            }}
            cancelled=false
            try "Starting analysis".write(to:folder.appendingPathComponent("progress"),atomically:true,encoding:.utf8)
            try p.run()
            worker=p
            js("busy('Starting analysis')")
            timer=Timer.scheduledTimer(withTimeInterval:0.5,repeats:true){_ in
                if let msg=try? String(contentsOf:folder.appendingPathComponent("progress"),encoding:.utf8){ self.js("busy(\(encode(msg)))") }
            }
        } catch {NSAlert(error:error).runModal()}
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,let body=message.body as? [String:Any],let op=body["op"] as? String else{return}
        if op=="mix",let folder=current {
            do {try mixer.update(folder,body)} catch {
                mixer.reset()
                js("mixError()")
            }
            return
        }
        if op=="library",let state=body["state"] as? [String:Any] {
            do {
                try JSONSerialization.data(withJSONObject:state).write(to:library.appendingPathComponent("library.json"),options:.atomic)
            } catch {js("failure('Could not save your library. Check free disk space.')")}
            return
        }
        if op=="cancel" {cancelled=true;if worker?.isRunning==true {worker?.terminate()};return}
        guard worker==nil else{return}
        switch op {
        case "ready","home":show()
        case "edits":
            if let dir=current,body["id"] as? String == dir.lastPathComponent,
               let changes=body["changes"] as? [String:Any],let tab=body["tab"] as? String,let guide=body["guide"] as? String {
                do {
                    try JSONSerialization.data(withJSONObject:changes).write(to:dir.appendingPathComponent("edits.json"),options:.atomic)
                    try tab.write(to:dir.appendingPathComponent("tab.txt"),atomically:true,encoding:.utf8)
                    try guide.write(to:dir.appendingPathComponent("fingerings.txt"),atomically:true,encoding:.utf8)
                } catch {js("failure('Could not save your note changes. Check disk space.')")}
            }
        case "cache":if let dir=current,body["id"] as? String == dir.lastPathComponent,let data=body["data"] as? String, (try? JSONSerialization.jsonObject(with:Data(data.utf8))) != nil {
            try? data.write(to:dir.appendingPathComponent("presentation-v1.json"),atomically:true,encoding:.utf8)
        }
        case "guide":if let dir=current,let text=body["text"] as? String {
            try? text.write(to:dir.appendingPathComponent("fingerings.txt"),atomically:true,encoding:.utf8)
        }
        case "preview":
            if let dir=current,body["id"] as? String==dir.lastPathComponent,
               var request=body["request"] as? [String:Any] {
                if request["mode"] as? String=="export" {
                    let panel=NSOpenPanel()
                    panel.allowedContentTypes=[UTType(filenameExtension:"fretlens") ?? .data]
                    panel.prompt="Compare"
                    guard panel.runModal() == .OK,let url=panel.url else {return}
                    request["export_path"]=url.path
                }
                start("preview",dir,encode(request))
            }
        case "import":pick()
        case "save":save()
        case "portable":portable()
        case "select":if let id=body["id"] as? String {show(id)}
        case "folder":if let dir=current { NSWorkspace.shared.open(dir) }

        default:break
        }
    }
}
let app=NSApplication.shared
let studio=Studio()
app.setActivationPolicy(.regular)
app.delegate=studio
app.run()
