import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const SIGNAL = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function App() {
  const [screen, setScreen] = useState('menu');
  const [name, setName] = useState('');
  const [room, setRoom] = useState('ABYSS');
  const [muted, setMuted] = useState(false);
  const [connected, setConnected] = useState(false);
  const [players, setPlayers] = useState([]);
  const [me, setMe] = useState(null);
  const [message, setMessage] = useState('');
  const [fear, setFear] = useState(18);
  const [pulse, setPulse] = useState(false);
  const [whisper, setWhisper] = useState('SYSTEM // SIGNAL LOST');
  const ws = useRef(null); const keys = useRef({}); const pos = useRef({ x: 50, y: 50 });
  const peers = useRef(new Map()); const localStream = useRef(null); const lastPulse = useRef(0);

  const notify = text => { setMessage(text); window.setTimeout(() => setMessage(''), 2600); };
  const send = payload => ws.current?.readyState === 1 && ws.current.send(JSON.stringify(payload));

  const makePeer = async (id, initiator) => {
    const pc = new RTCPeerConnection(SIGNAL); peers.current.set(id, pc);
    localStream.current?.getTracks().forEach(t => pc.addTrack(t, localStream.current));
    pc.onicecandidate = e => e.candidate && send({ type: 'signal', to: id, data: { candidate: e.candidate } });
    pc.ontrack = e => { const audio = new Audio(); audio.srcObject = e.streams[0]; audio.autoplay = true; audio.volume = muted ? 0 : 1; };
    if (initiator) { const offer = await pc.createOffer(); await pc.setLocalDescription(offer); send({ type: 'signal', to: id, data: { description: pc.localDescription } }); }
    return pc;
  };

  const join = async () => {
    const clean = (name || 'NIGHTWALKER').trim().slice(0, 18);
    const code = (room || 'ABYSS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'ABYSS';
    try { localStream.current = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { notify('마이크 권한이 없어 음성채팅 없이 입장합니다.'); }
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const endpoint = import.meta.env.DEV ? 'ws://localhost:10000/ws' : `${protocol}://${location.host}/ws`;
    ws.current = new WebSocket(endpoint);
    ws.current.onopen = () => { send({ type: 'join', name: clean, room: code }); setConnected(true); setScreen('game'); };
    ws.current.onerror = () => notify('통신 채널을 열지 못했습니다. 서버 상태를 확인하세요.');
    ws.current.onclose = () => { setConnected(false); notify('신호가 끊겼습니다.'); };
    ws.current.onmessage = async e => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'joined') { setMe(msg.id); setPlayers(msg.players); msg.players.filter(p => p.id !== msg.id).forEach(p => makePeer(p.id, true)); notify(`방 ${msg.room} 접속 // ${msg.players.length}명`); }
      if (msg.type === 'player:joined') { setPlayers(p => [...p, msg.player]); makePeer(msg.player.id, false); setWhisper(`${msg.player.name} // ENTERED THE DARK`); }
      if (msg.type === 'player:moved') setPlayers(p => p.map(x => x.id === msg.id ? { ...x, x: msg.x, y: msg.y } : x));
      if (msg.type === 'player:left') { setPlayers(p => p.filter(x => x.id !== msg.id)); peers.current.get(msg.id)?.close(); peers.current.delete(msg.id); }
      if (msg.type === 'pulse') { setPulse(true); setFear(f => clamp(f + 6, 0, 100)); setTimeout(() => setPulse(false), 650); }
      if (msg.type === 'signal') {
        let pc = peers.current.get(msg.from) || await makePeer(msg.from, false); const data = msg.data;
        if (data.description) { await pc.setRemoteDescription(data.description); if (data.description.type === 'offer') { const answer = await pc.createAnswer(); await pc.setLocalDescription(answer); send({ type: 'signal', to: msg.from, data: { description: pc.localDescription } }); } }
        if (data.candidate) try { await pc.addIceCandidate(data.candidate); } catch {}
      }
      if (msg.type === 'error') notify(msg.message);
    };
  };

  useEffect(() => {
    const down = e => { keys.current[e.key.toLowerCase()] = true; if (e.key === ' ') { e.preventDefault(); triggerPulse(); } if (e.key.toLowerCase() === 'v') setMuted(m => !m); };
    const up = e => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });
  useEffect(() => {
    if (screen !== 'game') return; let frame;
    const loop = () => { const k = keys.current; let dx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0); let dy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0); const speed = k.shift ? 0.34 : 0.16;
      if (dx || dy) { const len = Math.hypot(dx, dy) || 1; pos.current.x = clamp(pos.current.x + dx / len * speed, 4, 96); pos.current.y = clamp(pos.current.y + dy / len * speed, 5, 95); setPlayers(ps => ps.map(p => p.id === me ? { ...p, x: pos.current.x, y: pos.current.y } : p)); send({ type: 'move', x: pos.current.x, y: pos.current.y }); setFear(f => clamp(f + 0.015, 0, 100)); }
      frame = requestAnimationFrame(loop); }; loop(); return () => cancelAnimationFrame(frame);
  }, [screen, me]);
  useEffect(() => { const timer = setInterval(() => { if (screen === 'game') { setFear(f => clamp(f - 0.7, 9, 100)); if (Math.random() < 0.2) setWhisper(['DON’T LOOK BACK', 'THE LIGHTS REMEMBER', 'SOMETHING MOVED', 'STAY TOGETHER'][Math.floor(Math.random() * 4)]); } }, 3500); return () => clearInterval(timer); }, [screen]);

  const triggerPulse = () => { if (Date.now() - lastPulse.current < 1800) return; lastPulse.current = Date.now(); setPulse(true); setFear(f => clamp(f - 13, 0, 100)); send({ type: 'pulse' }); setTimeout(() => setPulse(false), 700); };
  const leave = () => { ws.current?.close(); localStream.current?.getTracks().forEach(t => t.stop()); setScreen('menu'); setPlayers([]); setConnected(false); };

  if (screen === 'menu') return <main className="menu"><div className="grain" /><section className="title"><div className="eyebrow">CO-OP HORROR // 02–04 PLAYERS</div><h1>BLACKOUT<br/><em>ECHO</em></h1><p>목소리가 닿는 곳까지만, 어둠은 물러난다.</p></section><section className="panel"><label>CALLSIGN<input value={name} onChange={e => setName(e.target.value)} placeholder="NIGHTWALKER" maxLength="18" /></label><label>ROOM CODE<input value={room} onChange={e => setRoom(e.target.value.toUpperCase())} maxLength="6" /></label><button onClick={join}>ENTER THE FACILITY <span>↗</span></button><div className="rules"><span>WASD</span> MOVE <span>SPACE</span> LIGHT PULSE <span>V</span> MUTE VOICE</div></section><footer>ANOMALY RESEARCH WING 07 // NO SIGNAL // BUILD 1.0.0</footer></main>;

  return <main className="game"><div className="grain" /><div className="hud"><div><b>BLACKOUT ECHO</b><small>ROOM / {room.toUpperCase()} · {connected ? 'LIVE' : 'OFFLINE'}</small></div><div className="fear"><span>PROXIMITY</span><i><b style={{ width: `${fear}%` }} /></i></div><button className="mute" onClick={() => setMuted(m => !m)}>{muted ? 'MIC OFF' : 'MIC ON'}</button><button className="exit" onClick={leave}>LEAVE</button></div><div className={`world ${pulse ? 'pulse' : ''}`}><div className="vignette" /><div className="floor-grid" />{players.map(p => <div key={p.id} className={`player ${p.id === me ? 'me' : 'other'}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}><span className="light" /><span className="avatar" /> <label>{p.id === me ? 'YOU' : p.name}</label></div>)}<div className="entity"><div className="eyes" /></div><div className="terminal"><div className="screen-text">ECHO // 07</div></div></div><div className="whisper">{whisper}</div><div className="controls">[WASD] MOVE <span>·</span> [SHIFT] RUN <span>·</span> [SPACE] PULSE <span>·</span> [V] VOICE</div>{message && <div className="toast">{message}</div>}<aside className="players"><h3>SQUAD <small>{players.length}/4</small></h3>{players.map(p => <div key={p.id}><i className={p.id === me ? 'active' : ''} />{p.name}{p.id === me && <small> YOU</small>}</div>)}<div className="voice-note">마이크는 HTTPS 또는 localhost에서만 작동합니다.</div></aside></main>;
}

createRoot(document.getElementById('root')).render(<App />);
