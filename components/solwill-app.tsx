'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { AnchorProvider, BN, Idl, Program } from '@coral-xyz/anchor'
import { Buffer } from 'buffer'
import { Connection, PublicKey, SystemProgram, LAMPORTS_PER_SOL } from '@solana/web3.js'
import { ConnectionProvider, WalletProvider, useConnection, useWallet } from '@solana/wallet-adapter-react'
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui'
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronDown, Clock3, Heart, LockKeyhole, Menu, Shield, ShieldCheck, Sparkles, Wallet, Zap } from 'lucide-react'

if (typeof window !== 'undefined') {
  ;(globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer
}

const WalletMultiButton = dynamic(
  () => import('@solana/wallet-adapter-react-ui').then((module) => module.WalletMultiButton),
  { ssr: false },
)

const PROGRAM_ID = new PublicKey('5QyjXjweKPfaGmQw11ArWfg7vK59JJ9xcnQwJWiAhdPw')
const ENDPOINT = 'https://api.devnet.solana.com'
const idl = {
  version: '0.1.0', name: 'last_word',
  instructions: [
    { name: 'create', accounts: [{ name: 'will', isMut: true, isSigner: false }, { name: 'owner', isMut: true, isSigner: true }, { name: 'systemProgram', isMut: false, isSigner: false }], args: [{ name: 'beneficiary', type: 'publicKey' }, { name: 'windowSecs', type: 'i64' }] },
    { name: 'deposit', accounts: [{ name: 'will', isMut: true, isSigner: false }, { name: 'owner', isMut: true, isSigner: true }, { name: 'systemProgram', isMut: false, isSigner: false }], args: [{ name: 'amount', type: 'u64' }] },
    { name: 'checkin', accounts: [{ name: 'will', isMut: true, isSigner: false }, { name: 'owner', isMut: false, isSigner: true }], args: [] },
    { name: 'claim', accounts: [{ name: 'will', isMut: true, isSigner: false }, { name: 'beneficiary', isMut: true, isSigner: false }, { name: 'caller', isMut: false, isSigner: true }], args: [] },
  ],
  accounts: [{ name: 'Will', type: { kind: 'struct', fields: [{ name: 'owner', type: 'publicKey' }, { name: 'beneficiary', type: 'publicKey' }, { name: 'window', type: 'i64' }, { name: 'lastCheckin', type: 'i64' }] } }],
  errors: [{ code: 6000, name: 'StillAlive', msg: 'Owner is still alive' }],
} as unknown as Idl

function WalletShell() {
  const wallets = useMemo(() => [new PhantomWalletAdapter()], [])
  return <ConnectionProvider endpoint={ENDPOINT}><WalletProvider wallets={wallets} autoConnect={false}><WalletModalProvider><SolWill /></WalletModalProvider></WalletProvider></ConnectionProvider>
}

function SolWill() {
  const { connection } = useConnection()
  const wallet = useWallet()
  const [tab, setTab] = useState<'create' | 'deposit' | 'dashboard' | 'claim'>('create')
  const [beneficiaryAddress, setBeneficiaryAddress] = useState('')
  const [windowSecs, setWindowSecs] = useState('60')
  const [amount, setAmount] = useState('0.1')
  const [ownerLookup, setOwnerLookup] = useState('')
  const [willData, setWillData] = useState<{ owner: PublicKey; beneficiary: PublicKey; window: BN; lastCheckin: BN } | null>(null)
  const [vault, setVault] = useState(0)
  const [now, setNow] = useState(0)
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<{ text: string; signature?: string; error?: boolean } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [claimWill, setClaimWill] = useState<{ data: typeof willData; pda: PublicKey } | null>(null)
  const program = useMemo(() => {
    if (!wallet.publicKey || !wallet.signTransaction || !wallet.signAllTransactions) return null
    const provider = new AnchorProvider(connection, wallet as never, AnchorProvider.defaultOptions())
    return new Program(idl, PROGRAM_ID, provider)
  }, [connection, wallet.publicKey, wallet.signTransaction, wallet.signAllTransactions])
  const owner = wallet.publicKey
  const [willPda] = useMemo(() => owner ? PublicKey.findProgramAddressSync([Buffer.from('will'), owner.toBuffer()], PROGRAM_ID) : [null, 0], [owner])

  const refreshWill = useCallback(async (target: PublicKey | null = willPda) => {
    if (!program || !target) { setWillData(null); return }
    try {
      const [will, balance, rent] = await Promise.all([
        program.account.will.fetch(target) as Promise<{ owner: PublicKey; beneficiary: PublicKey; window: BN; lastCheckin: BN }>,
        connection.getBalance(target),
        connection.getMinimumBalanceForRentExemption(8 + 32 + 32 + 8 + 8),
      ])
      setWillData(will)
      setVault(Math.max(0, balance - rent))
    } catch { if (target.equals(willPda ?? target)) setWillData(null) }
  }, [program, connection, willPda])

  useEffect(() => { void refreshWill() }, [refreshWill])
  useEffect(() => {
    setMounted(true)
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(null), 9000); return () => window.clearTimeout(timer) }, [notice])

  const transact = async (label: string, action: () => Promise<string>, after?: () => Promise<void>) => {
    setLoading(true); setNotice(null)
    try {
      const signature = await action()
      setNotice({ text: `${label} confirmed on devnet`, signature })
      await after?.()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Transaction could not be completed.'
      setNotice({ text: message.includes('User rejected') ? 'Transaction cancelled in your wallet.' : message.replace(/^Error:\s*/, '').slice(0, 190), error: true })
    } finally { setLoading(false) }
  }
  const createWill = async () => {
    if (!program || !owner || !willPda) return setNotice({ text: 'Connect Phantom to create your will.', error: true })
    try { new PublicKey(beneficiaryAddress); if (!Number.isSafeInteger(Number(windowSecs)) || Number(windowSecs) < 1) throw new Error('Enter a valid check-in window in seconds.') } catch (e) { return setNotice({ text: e instanceof Error ? e.message : 'Enter a valid beneficiary address.', error: true }) }
    await transact('Will created', () => program.methods.create(new PublicKey(beneficiaryAddress), new BN(windowSecs)).accounts({ will: willPda, owner, systemProgram: SystemProgram.programId }).rpc(), async () => { await refreshWill() })
  }
  const depositSol = async () => {
    if (!program || !owner || !willPda) return setNotice({ text: 'Connect Phantom to deposit SOL.', error: true })
    const lamports = Math.round(Number(amount) * LAMPORTS_PER_SOL)
    if (!Number.isFinite(lamports) || lamports <= 0) return setNotice({ text: 'Enter a SOL amount greater than zero.', error: true })
    await transact('Deposit complete', () => program.methods.deposit(new BN(lamports)).accounts({ will: willPda, owner, systemProgram: SystemProgram.programId }).rpc(), () => refreshWill())
  }
  const checkIn = async () => {
    if (!program || !owner || !willPda) return
    setConfirming(false)
    await transact('Check-in complete', () => program.methods.checkin().accounts({ will: willPda, owner }).rpc(), () => refreshWill())
  }
  const lookupWill = async () => {
    if (!program) return setNotice({ text: 'Connect Phantom to look up a will.', error: true })
    try {
      const lookupOwner = new PublicKey(ownerLookup.trim())
      const [pda] = PublicKey.findProgramAddressSync([Buffer.from('will'), lookupOwner.toBuffer()], PROGRAM_ID)
      const data = await program.account.will.fetch(pda) as NonNullable<typeof willData>
      setClaimWill({ data, pda }); setNotice(null)
    } catch { setClaimWill(null); setNotice({ text: 'No will found for that address. Check the owner wallet and try again.', error: true }) }
  }
  const triggerClaim = async () => {
    if (!program || !claimWill?.data || !wallet.publicKey) return
    await transact('Claim submitted', () => program.methods.claim().accounts({ will: claimWill.pda, beneficiary: claimWill.data!.beneficiary, caller: wallet.publicKey! }).rpc(), async () => { await refreshWill(); setClaimWill(null) })
  }
  const deadline = willData ? willData.lastCheckin.toNumber() + willData.window.toNumber() : 0
  const secondsLeft = willData ? Math.max(0, deadline - Math.floor(now / 1000)) : 0
  const alive = secondsLeft > 0
  const deadlineForLookup = claimWill?.data ? claimWill.data.lastCheckin.toNumber() + claimWill.data.window.toNumber() : 0
  const claimReady = !!claimWill?.data && Math.floor(now / 1000) >= deadlineForLookup
  const fmt = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60; return `${d}d ${h}h ${m}m ${sec}s` }
  const short = (value: string) => `${value.slice(0, 5)}…${value.slice(-5)}`
  const scrollApp = () => document.getElementById('app')?.scrollIntoView({ behavior: 'smooth' })

  return <div className="solwill min-h-screen overflow-hidden">
    <header className="site-nav"><a href="#top" className="brand"><span className="brand-mark"><Shield size={19} strokeWidth={2.2} /></span>SolWill<span className="brand-period">.</span></a><nav className="nav-links"><a href="#how-it-works">How it works</a><a href="#app">Launch app</a></nav><div className="nav-action">{mounted ? <WalletMultiButton className="wallet-connect">{owner ? short(owner.toBase58()) : 'Connect wallet'}</WalletMultiButton> : <button type="button" className="wallet-connect">Connect wallet</button>}<button className="mobile-menu" aria-label="Scroll to app" onClick={scrollApp}><Menu /></button></div></header>
    <main id="top">
      <section className="hero-shell"><div className="hero-glow"/><div className="hero-grid"/><div className="hero-copy"><div className="eyebrow"><span className="alive-dot"/> NON-CUSTODIAL INHERITANCE</div><h1>Your crypto.<br/><span>In good hands.</span></h1><p className="hero-description">SolWill is an onchain guardian. Check in now and then. If you ever go silent, your SOL passes to the people you love. No lawyers, no seed phrases to hand over.</p><div className="hero-actions"><button className="button-primary" onClick={scrollApp}>Create your will <ArrowRight size={17}/></button><a className="button-quiet" href="#how-it-works">How it works <ArrowDown size={15}/></a></div><div className="hero-proof"><div className="proof-avatars"><span>J</span><span>A</span><span>M</span></div><span>A quieter kind of security</span><span className="proof-separator"/> <span className="proof-chain"><span className="mini-dot"/> Solana devnet</span></div></div>
        <div className="countdown-stage"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><article className="countdown-card"><div className="card-topline"><span className="card-label"><span className="alive-dot"/> YOUR SAFETY NET</span><span className="card-menu">•••</span></div><div className="ring-wrap"><svg className="countdown-ring" viewBox="0 0 220 220" aria-label="Countdown ring"><circle className="ring-track" cx="110" cy="110" r="94"/><circle className="ring-progress" cx="110" cy="110" r="94"/></svg><div className="ring-center"><div className="ring-icon"><ShieldCheck size={21}/></div><span className="ring-small">NEXT CHECK-IN IN</span><strong>29<span>d</span> 23<span>h</span></strong><span className="ring-foot"><span className="alive-dot"/> You&apos;re all set</span></div></div><div className="card-divider"/><div className="countdown-meta"><div><span>YOUR WILL</span><strong>Protected</strong></div><div className="solana-chip"><span>◎</span> SOLANA</div></div></article><div className="floating-pill"><span className="floating-icon"><Heart size={15}/></span><span><strong>Made for the ones you love</strong><small>Thoughtful by design</small></span></div><div className="floating-orb orb-top"/><div className="floating-orb orb-bottom"/></div>
      </section>
      <section className="problem-section"><div className="section-kicker">THE QUIET PROBLEM</div><h2>Some things are too important<br/>to leave to chance.</h2><div className="problem-grid"><article className="problem-card"><span className="problem-index">01 / THE REALITY</span><div className="problem-icon"><LockKeyhole size={19}/></div><h3>Fortunes can disappear</h3><p>Digital assets can become unreachable when no one knows they exist.</p></article><article className="problem-card"><span className="problem-index">02 / THE GAP</span><div className="problem-icon"><ArrowUpRight size={19}/></div><h3>No built-in recovery</h3><p>Self-custody gives you control, but rarely a plan for what comes next.</p></article><article className="problem-card"><span className="problem-index">03 / THE FRICTION</span><div className="problem-icon"><Sparkles size={19}/></div><h3>Inheritance feels complicated</h3><p>Most legacy tools feel made for institutions, not the people you love.</p></article></div></section>
      <section className="how-section" id="how-it-works"><div className="how-intro"><div className="section-kicker">SIMPLE BY DESIGN</div><h2>A small check-in.<br/><span>A lasting promise.</span></h2><p>No complicated setup. Just a straightforward plan that stays onchain and in your hands.</p><a className="text-link" href="#app">Set up your will <ArrowRight size={15}/></a></div><div className="steps-column"><article className="step-row"><div className="step-num">01</div><div className="step-icon"><Wallet size={20}/></div><div><h3>Create your will</h3><p>Choose the wallet you want to protect and who should receive it.</p></div></article><article className="step-row"><div className="step-num">02</div><div className="step-icon"><ArrowUpRight size={20}/></div><div><h3>Deposit SOL</h3><p>Fund your onchain vault, ready for the person you chose.</p></div></article><article className="step-row"><div className="step-num">03</div><div className="step-icon"><Clock3 size={20}/></div><div><h3>Check in to stay alive</h3><p>A simple check-in resets your timer. You&apos;re always in control.</p></div></article><div className="claim-note"><div className="claim-note-icon"><Check size={15}/></div><p>If you go silent, your beneficiary can claim.</p><span>That&apos;s the whole promise.</span></div></div></section>
      <section className="app-section" id="app"><div className="app-heading"><div><div className="section-kicker">THE SOLWILL APP</div><h2>Your plan, your keys.</h2><p>Everything happens onchain. You stay in control at every step.</p></div><div className="network-badge"><span className="alive-dot"/> Solana devnet</div></div><div className="app-window"><div className="app-window-top"><div className="window-brand"><span className="brand-mark small"><Shield size={15}/></span>SolWill</div><div className="window-controls"><span/><span/><span/></div><div className="window-network"><span className="alive-dot"/> DEVNET</div></div>
        {!owner ? <div className="connect-gate"><div className="connect-art"><div className="connect-art-ring"><ShieldCheck size={34}/></div></div><div className="section-kicker">YOUR ONCHAIN SAFETY NET</div><h3>Start with your wallet.</h3><p>Connect Phantom on Solana devnet to create a will, protect your SOL, and check in anytime.</p>{mounted ? <WalletMultiButton className="wallet-connect gate-connect">Connect Phantom (devnet)</WalletMultiButton> : <button type="button" className="wallet-connect gate-connect">Connect Phantom (devnet)</button>}<span className="gate-note"><LockKeyhole size={13}/> Your keys never leave your wallet</span></div> : <><div className="app-toolbar"><div className="wallet-label"><span className="wallet-avatar"><Wallet size={15}/></span><span><small>CONNECTED WALLET</small><strong>{short(owner.toBase58())}</strong></span></div>{mounted ? <WalletMultiButton className="wallet-connect wallet-compact">{short(owner.toBase58())}</WalletMultiButton> : <button type="button" className="wallet-connect wallet-compact">{short(owner.toBase58())}</button>}</div><div className="app-tabs" role="tablist" aria-label="Will actions">{(['create','deposit','dashboard','claim'] as const).map((key) => <button role="tab" aria-selected={tab === key} className={tab === key ? 'app-tab active' : 'app-tab'} key={key} onClick={() => setTab(key)}>{key === 'dashboard' ? 'My Will' : key === 'create' ? 'Create' : key[0].toUpperCase() + key.slice(1)}</button>)}</div><div className="app-content">
          {tab === 'create' && <div className="form-panel"><div className="panel-heading"><div className="section-kicker">STEP 01 · CREATE</div><h3>Who should inherit?</h3><p>Choose the wallet that should receive your SOL if you stop checking in.</p></div><label className="field-label" htmlFor="beneficiary">Beneficiary wallet address</label><input id="beneficiary" className="app-input" value={beneficiaryAddress} onChange={(e) => setBeneficiaryAddress(e.target.value)} placeholder="Enter a Solana wallet address" autoComplete="off"/><label className="field-label field-spaced" htmlFor="window">Check-in window</label><div className="input-suffix"><input id="window" className="app-input" type="number" min="1" value={windowSecs} onChange={(e) => setWindowSecs(e.target.value)}/><span>seconds</span></div><p className="field-help">Use 60 for demo, 2592000 for 30 days.</p><button className="button-primary wide-button" disabled={loading} onClick={createWill}>{loading ? 'Waiting for wallet…' : 'Create my will'} <ArrowRight size={16}/></button><p className="devnet-warning">Devnet only. SOL here has no monetary value.</p></div>}
          {tab === 'deposit' && <div className="form-panel"><div className="panel-heading"><div className="section-kicker">STEP 02 · FUND</div><h3>Leave something meaningful.</h3><p>Deposit SOL into your will&apos;s program-controlled account.</p></div><label className="field-label" htmlFor="amount">Amount to deposit</label><div className="input-suffix amount-input"><input id="amount" className="app-input" type="number" min="0.000000001" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)}/><span>SOL</span></div><div className="balance-hint"><span>Available on devnet</span><span>Wallet balance varies</span></div><button className="button-primary wide-button" disabled={loading || !willData} onClick={depositSol}>{loading ? 'Waiting for wallet…' : !willData ? 'Create a will first' : 'Deposit SOL'} <ArrowRight size={16}/></button><p className="devnet-warning">Only test SOL on devnet. Never send mainnet assets.</p></div>}
          {tab === 'dashboard' && <div className="dashboard-panel"><div className="dashboard-title"><div><div className="section-kicker">YOUR PLAN</div><h3>My will</h3></div>{willData && <span className={alive ? 'status-pill alive-status' : 'status-pill claim-status'}><span className="alive-dot"/>{alive ? 'Alive' : 'Claimable'}</span>}</div>{willData ? <><div className="vault-card"><div className="vault-copy"><span>PROTECTED BALANCE</span><strong>{(vault / LAMPORTS_PER_SOL).toLocaleString(undefined, { maximumFractionDigits: 4 })} <em>SOL</em></strong><small>Held in your onchain will account</small></div><div className="vault-emblem"><ShieldCheck size={23}/></div></div><div className="data-grid"><div className="data-cell"><span>BENEFICIARY</span><strong>{short(willData.beneficiary.toBase58())}</strong></div><div className="data-cell"><span>CHECK-IN WINDOW</span><strong>{willData.window.toNumber() < 86400 ? `${willData.window.toNumber()} seconds` : `${Math.round(willData.window.toNumber() / 86400)} days`}</strong></div><div className="data-cell"><span>LAST CHECK-IN</span><strong>{new Date(willData.lastCheckin.toNumber() * 1000).toLocaleString()}</strong></div><div className="data-cell"><span>WILL ACCOUNT</span><strong>{willPda ? short(willPda.toBase58()) : '—'}</strong></div></div><div className="timer-card"><div className="timer-header"><span>NEXT CHECK-IN DUE IN</span><span className={alive ? 'timer-status' : 'timer-status overdue'}>{alive ? 'ON TRACK' : 'PAST DUE'}</span></div><strong className="timer-digits">{fmt(secondsLeft)}</strong><div className="timer-track"><span style={{ width: `${Math.max(4, Math.min(100, secondsLeft / Math.max(1, willData.window.toNumber()) * 100))}%` }}/></div></div><button className="button-primary wide-button checkin-button" disabled={loading} onClick={() => setConfirming(true)}>{loading ? 'Waiting for wallet…' : <><Check size={17}/> I&apos;m alive</>}</button></> : <div className="empty-will"><div className="empty-icon"><Shield size={22}/></div><h4>No will found for this wallet.</h4><p>Create your will first, then come back here to see your plan.</p><button className="button-primary" onClick={() => setTab('create')}>Create a will <ArrowRight size={15}/></button></div>}</div>}
          {tab === 'claim' && <div className="form-panel"><div className="panel-heading"><div className="section-kicker">FOR BENEFICIARIES</div><h3>Here for someone?</h3><p>Look up a will using the wallet address of the person who created it.</p></div><label className="field-label" htmlFor="owner-lookup">Will owner wallet address</label><input id="owner-lookup" className="app-input" value={ownerLookup} onChange={(e) => setOwnerLookup(e.target.value)} placeholder="Enter the owner&apos;s Solana address" autoComplete="off"/><button className="button-secondary wide-button lookup-button" disabled={loading} onClick={lookupWill}>Look up will <ArrowRight size={16}/></button>{claimWill?.data && <div className="claim-result"><div className="claim-result-head"><span>WILL FOUND</span><span className={claimReady ? 'status-pill claim-status' : 'status-pill alive-status'}>{claimReady ? 'Claimable' : 'Owner alive'}</span></div><div className="claim-detail"><span>BENEFICIARY</span><strong>{short(claimWill.data.beneficiary.toBase58())}</strong></div><div className="claim-detail"><span>DEADLINE</span><strong>{new Date(deadlineForLookup * 1000).toLocaleString()}</strong></div><div className={claimReady ? 'claim-deadline ready' : 'claim-deadline'}>{claimReady ? 'The check-in window has passed.' : `Time remaining · ${fmt(Math.max(0, deadlineForLookup - Math.floor(now / 1000)))}`}</div><button className="button-primary wide-button" disabled={!claimReady || loading || !wallet.publicKey?.equals(claimWill.data.beneficiary)} onClick={triggerClaim}>{loading ? 'Waiting for wallet…' : !wallet.publicKey?.equals(claimWill.data.beneficiary) ? 'Connect the beneficiary wallet to claim' : claimReady ? 'Trigger claim' : 'Claim not available yet'} <ArrowRight size={16}/></button></div>}<p className="devnet-warning">Claims require the connected wallet to be the named beneficiary.</p></div>}
        </div><div className="app-window-footer"><span><LockKeyhole size={13}/> Transactions signed by your wallet</span><a href={`https://explorer.solana.com/address/${PROGRAM_ID.toBase58()}?cluster=devnet`} target="_blank" rel="noreferrer">View program <ArrowUpRight size={12}/></a></div></>}
      </div><div className="app-footnote"><span className="alive-dot"/> Securely connected to Solana devnet <span className="footnote-separator">·</span> No real funds</div></section>
    </main>
    <footer className="site-footer"><a href="#top" className="brand"><span className="brand-mark"><Shield size={17}/></span>SolWill<span className="brand-period">.</span></a><p>Make a plan. Find a little peace.</p><div className="footer-right"><span><span className="alive-dot"/> Built on Solana devnet</span><a href={`https://explorer.solana.com/address/${PROGRAM_ID.toBase58()}?cluster=devnet`} target="_blank" rel="noreferrer">Program <span className="program-address">{short(PROGRAM_ID.toBase58())}</span><ArrowUpRight size={12}/></a></div></footer>
    {notice && <div className={notice.error ? 'toast toast-error' : 'toast'} role="status"><span className="toast-icon">{notice.error ? '!' : <Check size={14}/>}</span><span>{notice.text}{notice.signature && <> · <a href={`https://explorer.solana.com/tx/${notice.signature}?cluster=devnet`} target="_blank" rel="noreferrer">View transaction <ArrowUpRight size={11}/></a></>}</span><button aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button></div>}
    {confirming && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirming(false) }}><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title"><div className="modal-icon"><Check size={22}/></div><div className="section-kicker">A MOMENT FOR YOU</div><h3 id="confirm-title">Confirm you&apos;re still here.</h3><p>This resets your check-in timer and keeps your will safely in your hands.</p><div className="modal-actions"><button className="button-secondary" onClick={() => setConfirming(false)}>Not now</button><button className="button-primary" disabled={loading} onClick={checkIn}>{loading ? 'Waiting for wallet…' : 'Yes, I’m here'} <ArrowRight size={15}/></button></div></div></div>}
  </div>
}

export default function SolWillApp() { return <WalletShell /> }
