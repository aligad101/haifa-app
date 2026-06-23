import { useEffect, useRef, useState } from 'react'

/**
 * QR Scanner using ZXing library — most reliable cross-platform scanner
 * Used by many production apps. Works on iOS Safari and Android Chrome.
 */
export default function QRScannerCamera({ onScan, onClose }) {
  const videoRef  = useRef(null)
  const streamRef = useRef(null)
  const readerRef = useRef(null)
  const doneRef   = useRef(false)
  const [status, setStatus] = useState('starting') // starting | scanning | error
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    startScanner()
    return () => cleanup()
  }, [])

  async function startScanner() {
    try {
      setStatus('starting')

      // 1. Get camera stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width:  { ideal: 1280 },
          height: { ideal: 720 }
        }
      })
      streamRef.current = stream

      if (!videoRef.current) return
      videoRef.current.srcObject = stream

      await new Promise((resolve, reject) => {
        videoRef.current.onloadedmetadata = resolve
        videoRef.current.onerror = reject
      })
      await videoRef.current.play()

      // 2. Start ZXing scanning
      const { BrowserMultiFormatReader } = await import('@zxing/library')
      readerRef.current = new BrowserMultiFormatReader()

      setStatus('scanning')

      readerRef.current.decodeFromStream(stream, videoRef.current, (result, err) => {
        if (result && !doneRef.current) {
          doneRef.current = true
          const text = result.getText()
          cleanup()
          onScan(text)
        }
        // Ignore decode errors — they fire constantly while searching
      })

    } catch (err) {
      console.error('Scanner error:', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMsg('Camera permission denied. Please allow camera access in your browser settings and try again.')
      } else if (err.name === 'NotFoundError') {
        setErrorMsg('No camera found on this device.')
      } else {
        setErrorMsg('Could not start camera: ' + (err.message || 'Unknown error'))
      }
      setStatus('error')
    }
  }

  function cleanup() {
    try { readerRef.current?.reset() } catch {}
    try {
      streamRef.current?.getTracks().forEach(t => t.stop())
    } catch {}
  }

  if (status === 'error') return (
    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:32, gap:16, background:'#111' }}>
      <div style={{ fontSize:52 }}>📵</div>
      <div style={{ color:'#fff', fontSize:14, textAlign:'center', lineHeight:1.6 }}>{errorMsg}</div>
      <button onClick={startScanner} style={{ background:'var(--green)', color:'#fff', border:'none', borderRadius:12, padding:'14px 28px', fontSize:15, fontWeight:500, cursor:'pointer', width:'100%' }}>
        Try again
      </button>
      <button onClick={onClose} style={{ background:'rgba(255,255,255,0.1)', color:'#fff', border:'none', borderRadius:12, padding:'14px 28px', fontSize:15, cursor:'pointer', width:'100%' }}>
        Go back
      </button>
    </div>
  )

  return (
    <div style={{ flex:1, position:'relative', background:'#000', overflow:'hidden' }}>
      {/* Camera feed */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{ width:'100%', height:'100%', objectFit:'cover' }}
      />

      {/* Dark overlay with scan window */}
      <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
        {/* Top dark */}
        <div style={{ position:'absolute', top:0, left:0, right:0, height:'calc(50% - 130px)', background:'rgba(0,0,0,0.55)' }}/>
        {/* Bottom dark */}
        <div style={{ position:'absolute', bottom:0, left:0, right:0, height:'calc(50% - 130px)', background:'rgba(0,0,0,0.55)' }}/>
        {/* Left dark */}
        <div style={{ position:'absolute', top:'calc(50% - 130px)', left:0, width:'calc(50% - 130px)', height:260, background:'rgba(0,0,0,0.55)' }}/>
        {/* Right dark */}
        <div style={{ position:'absolute', top:'calc(50% - 130px)', right:0, width:'calc(50% - 130px)', height:260, background:'rgba(0,0,0,0.55)' }}/>

        {/* Gold corner brackets */}
        {[
          { top:'calc(50% - 130px)', left:'calc(50% - 130px)', borderTop:'3px solid #c9a84c', borderLeft:'3px solid #c9a84c' },
          { top:'calc(50% - 130px)', right:'calc(50% - 130px)', borderTop:'3px solid #c9a84c', borderRight:'3px solid #c9a84c' },
          { bottom:'calc(50% - 130px)', left:'calc(50% - 130px)', borderBottom:'3px solid #c9a84c', borderLeft:'3px solid #c9a84c' },
          { bottom:'calc(50% - 130px)', right:'calc(50% - 130px)', borderBottom:'3px solid #c9a84c', borderRight:'3px solid #c9a84c' },
        ].map((s, i) => (
          <div key={i} style={{ position:'absolute', width:32, height:32, ...s }}/>
        ))}

        {/* Scanning line */}
        {status === 'scanning' && (
          <div style={{
            position:'absolute',
            left:'calc(50% - 126px)',
            width:252,
            height:2,
            background:'rgba(201,168,76,0.9)',
            borderRadius:2,
            animation:'scanLine 2s ease-in-out infinite',
            top:'calc(50% - 126px)',
          }}/>
        )}
      </div>

      {/* Status label */}
      <div style={{ position:'absolute', bottom:40, left:0, right:0, textAlign:'center', pointerEvents:'none' }}>
        <div style={{ display:'inline-block', background:'rgba(0,0,0,0.6)', color:'rgba(255,255,255,0.9)', fontSize:13, padding:'8px 20px', borderRadius:20 }}>
          {status === 'starting' ? '⏳ Starting camera…' : '🔍 Point at customer QR code'}
        </div>
      </div>

      <style>{`
        @keyframes scanLine {
          0%   { transform: translateY(0px); }
          50%  { transform: translateY(248px); }
          100% { transform: translateY(0px); }
        }
      `}</style>
    </div>
  )
}
