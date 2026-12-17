import SwiftUI
import WebKit

@main
struct FretLens: App {
    var body: some Scene { WindowGroup { PracticeView().preferredColorScheme(.dark) } }
}

struct PracticeView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let config=WKWebViewConfiguration()
        config.allowsInlineMediaPlayback=true
        config.mediaTypesRequiringUserActionForPlayback=[]
        let view=WKWebView(frame:.zero,configuration:config)
        view.isOpaque=false
        view.backgroundColor = .black
        view.scrollView.contentInsetAdjustmentBehavior = .never
        let file=Bundle.main.url(forResource:"index",withExtension:"html")!
        view.loadFileURL(file,allowingReadAccessTo:file)
        return view
    }
    func updateUIView(_ uiView: WKWebView,context: Context) {}
}
