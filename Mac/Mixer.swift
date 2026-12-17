import AVFoundation

/// All tracks share one render graph and one time stretcher.
final class Mixer {
    private let engine=AVAudioEngine()
    private let bus=AVAudioMixerNode()
    private let pitch=AVAudioUnitTimePitch()
    private var tracks:[String:(AVAudioPlayerNode,AVAudioFile)]=[:]
    private var directory:URL?
    private var running=false
    private var rate:Float=1
    private let keys=["guitar","vocals","bass","drums","piano","other"]

    init(){
        engine.attach(bus)
        engine.attach(pitch)
        let stereo=AVAudioFormat(standardFormatWithSampleRate:44100,channels:2)!
        engine.connect(bus,to:pitch,format:stereo)
        engine.connect(pitch,to:engine.mainMixerNode,format:stereo)
    }
    func pause(){
        if running {
            bus.outputVolume=0
            for (p,_) in tracks.values {p.stop()}
            running=false
        }
    }
    func reset(){
        pause()
        engine.stop()
        for (p,_) in tracks.values {engine.detach(p)}
        tracks.removeAll()
        directory=nil
    }
    func update(_ folder:URL,_ msg:[String:Any]) throws {
        guard let seconds=msg["at"] as? Double,let speed=msg["rate"] as? Double,
              let levels=msg["levels"] as? [String:NSNumber],speed>0 else{return}
        if directory != folder {
            reset()
            for key in keys {
                let url=folder.appendingPathComponent(key+".m4a")
                if !FileManager.default.fileExists(atPath:url.path){continue}
                let file=try AVAudioFile(forReading:url)
                let node=AVAudioPlayerNode()
                engine.attach(node)
                engine.connect(node,to:bus,format:file.processingFormat)
                tracks[key]=(node,file)
            }
            engine.prepare()
            directory=folder
        }
        for (key,item) in tracks {item.0.volume=min(1,max(0,levels[key]?.floatValue ?? 0))}
        guard msg["playing"] as? Bool == true else {pause();return}
        if running && rate==Float(speed) && engine.isRunning {return}
        pause()
        rate=Float(speed)
        pitch.rate=rate
        pitch.bypass=rate==1
        if !engine.isRunning {try engine.start()}
        let lag=max(0,min(0.35,Date().timeIntervalSince1970-(msg["sent"] as? Double ?? Date().timeIntervalSince1970)))
        let lead=0.035
        let start=max(0,seconds+(lead+lag)*speed)
        for (p,f) in tracks.values {
            let first=AVAudioFramePosition(start*f.processingFormat.sampleRate)
            if first>=f.length {continue}
            p.scheduleSegment(f,startingFrame:first,frameCount:AVAudioFrameCount(clamping:f.length-first),at:nil)
            p.prepare(withFrameCount:2048)
        }
        let when=AVAudioTime(hostTime:mach_absolute_time()+AVAudioTime.hostTime(forSeconds:lead))
        bus.outputVolume=1
        for (p,_) in tracks.values {p.play(at:when)}
        running=true
    }
}
