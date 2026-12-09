import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from './api.js';

const currency = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 });
const formatDate = (date) => new Date(date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

function Icon({ name, size = 18 }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    account: <><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    deposit: <><path d="M12 19V5M5 12l7-7 7 7" /><path d="M4 21h16" /></>,
    withdraw: <><path d="M12 5v14M5 12l7 7 7-7" /><path d="M4 3h16" /></>,
    transfer: <><path d="M7 7h14l-4-4M17 17H3l4 4" /></>,
    bills: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    loan: <><path d="M12 3v18M17 7c0-2-2-3-5-3S7 5 7 7s2 3 5 4 5 2 5 4-2 4-5 4-5-1-5-3" /></>,
    savings: <><path d="M12 2 3 7l9 5 9-5-9-5ZM3 12l9 5 9-5M3 17l9 5 9-5" /></>,
    fixed: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 8h8v8H8zM2 9h2M20 9h2M9 2v2M15 2v2M9 20v2M15 20v2" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" /></>,
    overview: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></>,
    customers: <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    eyeOff: <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a14 14 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10.7 10.7 0 0 0 3-.4" /></>
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.activity}</svg>;
}

function PasswordField({ label, value, onChange, required = true, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return <label className="form-label password-label">{label}<span className="password-field">
    <input className="form-control" type={visible ? 'text' : 'password'} required={required} autoComplete={autoComplete} value={value || ''} onChange={onChange} />
    <button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible((current) => !current)}><Icon name={visible ? 'eyeOff' : 'eye'} size={17} /></button>
  </span></label>;
}

function AmountInput({ value, onChange, placeholder = '0.00', className = '', ...props }) {
  const displayValue = (value || '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  function handleChange(event) {
    const entered = event.target.value.replace(/,/g, '').replace(/[^\d.]/g, '');
    const decimalAt = entered.indexOf('.');
    const normalized = decimalAt === -1
      ? entered
      : `${entered.slice(0, decimalAt)}.${entered.slice(decimalAt + 1).replace(/\./g, '').slice(0, 2)}`;
    onChange(normalized);
  }
  return <span className={`money-input ${className}`}>
    <span className="money-input-currency">₦</span>
    <input {...props} className={`form-control ${className}`} type="text" inputMode="decimal" autoComplete="off" pattern="[0-9]+(,[0-9]{3})*(\\.[0-9]{1,2})?" value={displayValue} onChange={handleChange} placeholder={placeholder} />
  </span>;
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('banking-token')));
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem('banking-token')) return setLoading(false);
    api.get('/auth/me').then(({ data }) => setUser(data.user)).catch(() => localStorage.removeItem('banking-token')).finally(() => setLoading(false));
  }, []);

  function signIn(data) {
    localStorage.setItem('banking-token', data.token);
    setUser(data.user);
    navigate(data.user.role === 'ADMIN' ? '/admin' : '/dashboard');
  }
  function signOut() {
    localStorage.removeItem('banking-token');
    setUser(null);
    navigate('/login');
  }

  if (loading) return <div className="loading-screen">Loading your secure banking session…</div>;
  return <Routes>
    <Route path="/login" element={user ? <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} /> : <AuthPage mode="login" onAuth={signIn} />} />
    <Route path="/register" element={user ? <Navigate to="/dashboard" /> : <AuthPage mode="register" onAuth={signIn} />} />
    <Route path="/*" element={user ? <Workspace user={user} onUser={setUser} onSignOut={signOut} /> : <Navigate to="/login" replace />} />
  </Routes>;
}

function AuthPage({ mode, onAuth }) {
  const register = mode === 'register';
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    if (register && form.password !== form.confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/${mode}`, form);
      onAuth(data);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  }
  const field = (name, label, type = 'text', required = true) => type === 'password'
    ? <PasswordField key={name} label={label} required={required} autoComplete={name === 'confirmPassword' ? 'new-password' : register ? 'new-password' : 'current-password'} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} />
    : <label className="form-label" key={name}>{label}<input className="form-control" type={type} required={required} value={form[name] || ''} onChange={(event) => setForm({ ...form, [name]: event.target.value })} /></label>;
  return <main className="auth-page">
    <section className="auth-aside"><div className="brand"><span className="brand-mark">N</span> nexus</div><div className="auth-pitch"><span className="eyebrow">MONEY, MOVING FORWARD</span><h1>Your finances.<br />In sync.</h1><p>One clear place for everyday banking, savings and the goals ahead.</p><div className="auth-note">A better rhythm for your money <span>↗</span></div></div><div className="aside-footer">Nexus digital banking · Nigeria</div></section>
    <section className="auth-content"><div className="auth-form-wrap"><span className="eyebrow">{register ? 'GET STARTED' : 'WELCOME BACK'}</span><h2>{register ? 'Open your account' : 'Sign in to Nexus'}</h2><p className="muted">{register ? 'A better banking experience begins here.' : 'Enter your details to access your account.'}</p>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={submit} className="auth-form">
        {register && <div className="form-row">{field('firstName', 'First name')}{field('lastName', 'Last name')}</div>}
        {field('email', 'Email address', 'email')}
        {register && <div className="form-row">{field('phone', 'Nigerian phone number', 'tel')}{field('dateOfBirth', 'Date of birth', 'date')}</div>}
        {field('password', 'Password', 'password')}
        {register && field('confirmPassword', 'Confirm password', 'password')}
        <button className="btn btn-primary w-100 mt-2" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <span>→</span></button>
      </form>
      <p className="auth-switch">{register ? 'Already banking with us?' : 'New to Nexus?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      <p className="fine-print">Secure demo environment. Deposits and bill payments are simulated.</p>
    </div></section>
  </main>;
}

const userNav = [
  ['Dashboard', '/dashboard', 'home'], ['My Account', '/account', 'account'], ['Friends & requests', '/friends', 'customers'], ['Transactions', '/transactions', 'activity'],
  ['Deposit', '/deposit', 'deposit'], ['Withdraw', '/withdraw', 'withdraw'], ['Transfer', '/transfer', 'transfer'],
  ['Pay Bills', '/bills', 'bills'], ['Loans', '/loans', 'loan'], ['Savings', '/savings', 'savings'],
  ['Fixed Deposit', '/fixed-deposit', 'fixed'], ['Settings', '/settings', 'settings']
];

function Workspace({ user, onUser, onSignOut }) {
  const admin = user.role === 'ADMIN';
  return <div className="app-shell">
    <aside className="sidebar">
      <Link to={admin ? '/admin' : '/dashboard'} className="brand"><span className="brand-mark">N</span> nexus</Link>
      <div className="sidebar-section">{admin ? 'ADMINISTRATION' : 'YOUR BANK'}</div>
      {(admin ? [['Overview', '/admin', 'overview'], ['Customers', '/admin/users', 'customers'], ['Deposit approvals', '/admin/deposits', 'deposit'], ['Transactions', '/admin/transactions', 'activity'], ['Loan requests', '/admin/loans', 'loan'], ['Savings & deposits', '/admin/products', 'savings']] : userNav).map(([label, path, icon]) => <NavLink key={path} to={path} end={path === '/admin'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}><span className="nav-icon"><Icon name={icon} size={17} /></span>{label}</NavLink>)}
      <div className="sidebar-bottom"><div className="support-card"><span>Need a hand?</span><small>Our team is here for you.</small><a href="mailto:support@example.com">Contact support <Icon name="arrow" size={13} /></a></div><button className="nav-item signout" onClick={onSignOut}><span className="nav-icon"><Icon name="logout" size={17} /></span> Sign out</button></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="mobile-brand"><span className="brand-mark">N</span> nexus</div><span className="topbar-date">{new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })}</span><div className="user-chip"><span className="avatar">{user.firstName?.[0]}{user.lastName?.[0]}</span><div><strong>{user.firstName} {user.lastName}</strong><small>{admin ? 'Administrator' : 'Personal account'}</small></div></div></header>
      <div className="content"><Routes>
        <Route path="/dashboard" element={<Dashboard user={user} />} />
        <Route path="/account" element={<Account user={user} />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/deposit" element={<MoneyAction title="Deposit" description="Request a simulated deposit. Funds are credited only after an administrator reviews and approves it." action="Request deposit" endpoint="/transactions/deposit" type="deposit" />} />
        <Route path="/withdraw" element={<MoneyAction title="Withdraw" description="Move money out of your account." action="Withdraw funds" endpoint="/transactions/withdraw" type="withdraw" />} />
        <Route path="/transfer" element={<Transfer />} />
        <Route path="/friends" element={<Friends />} />
        <Route path="/bills" element={<Bills />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/savings" element={<Savings />} />
        <Route path="/fixed-deposit" element={<FixedDeposits />} />
        <Route path="/settings" element={<Settings user={user} onUser={onUser} />} />
        {admin && <>
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/deposits" element={<AdminDeposits />} />
          <Route path="/admin/transactions" element={<AdminTransactions />} />
          <Route path="/admin/loans" element={<AdminLoans />} />
          <Route path="/admin/products" element={<AdminProducts />} />
        </>}
        <Route path="*" element={<Navigate to={admin ? '/admin' : '/dashboard'} replace />} />
      </Routes></div>
    </main>
  </div>;
}

function PageHeading({ eyebrow, title, description, children }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p className="muted">{description}</p>}</div>{children}</div>;
}

function Notice({ notice, setNotice }) {
  if (!notice) return null;
  return <div className={`alert ${notice.type === 'error' ? 'alert-danger' : 'alert-success'} d-flex justify-content-between`}>{notice.text}<button className="btn-close" onClick={() => setNotice(null)} /></div>;
}

function useNotice() {
  const [notice, setNotice] = useState(null);
  async function run(request) {
    setNotice(null);
    try {
      const { data } = await request();
      setNotice({ type: 'success', text: data.message || 'Your request was completed.' });
      return data;
    } catch (error) {
      setNotice({ type: 'error', text: getErrorMessage(error) });
      return null;
    }
  }
  return { notice, setNotice, run };
}

function askTransactionPin() {
  const pin = window.prompt('Enter your 4-digit transaction PIN');
  if (pin === null) return null;
  if (!/^\d{4}$/.test(pin)) { window.alert('PIN must be exactly four digits.'); return null; }
  return pin;
}

function Dashboard({ user }) {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [balanceVisible, setBalanceVisible] = useState(true);
  useEffect(() => { api.get('/accounts/summary').then(({ data }) => setSummary(data)).catch((requestError) => setError(getErrorMessage(requestError))); }, []);
  return <>
    <PageHeading eyebrow="YOUR FINANCIAL HOME" title={`Welcome back, ${user.firstName}`} description="Your money, your momentum. Here's where things stand today." />
    {error && <div className="alert alert-danger">{error}</div>}
    <section className="balance-card"><div className="balance-copy"><span>AVAILABLE BALANCE</span><div className="balance-amount-row"><h2>{balanceVisible ? currency.format(summary?.account.balance || 0) : '₦ ••••••'}</h2><button className="balance-visibility" type="button" aria-label={balanceVisible ? 'Hide balance' : 'Show balance'} aria-pressed={!balanceVisible} onClick={() => setBalanceVisible((current) => !current)}><Icon name={balanceVisible ? 'eyeOff' : 'eye'} size={18} /></button></div><small>Account number <b>{summary?.account.accountNumber || user.accountNumber}</b></small></div><div className="balance-orbit">N</div><div className="balance-actions"><Link to="/deposit" className="btn btn-light"><Icon name="deposit" size={16} /> Add money</Link><Link to="/withdraw" className="btn btn-outline-light"><Icon name="withdraw" size={16} /> Withdraw</Link><Link to="/transfer" className="btn btn-outline-light"><Icon name="transfer" size={16} /> Transfer</Link></div></section>
    <div className="stat-grid"><StatCard label="Total deposits" value={currency.format(summary?.totals.deposits || 0)} icon="deposit" accent="mint" /><StatCard label="Total withdrawals" value={currency.format(summary?.totals.withdrawals || 0)} icon="withdraw" accent="sand" /><StatCard label="Account status" value={summary?.account.status || user.status} icon="account" accent="blue" /></div>
    <div className="section-heading"><div><span className="eyebrow">YOUR ACTIVITY</span><h2>Recent transactions</h2></div><Link to="/transactions" className="text-link">View all <Icon name="arrow" size={14} /></Link></div>
    <TransactionTable transactions={summary?.recentTransactions || []} />
    <div className="section-heading quick-heading"><div><span className="eyebrow">BANKING, MADE SIMPLE</span><h2>Quick actions</h2></div></div>
    <div className="quick-grid">{[['Deposit','/deposit','deposit'],['Withdraw','/withdraw','withdraw'],['Transfer','/transfer','transfer'],['Pay bills','/bills','bills'],['Loans','/loans','loan'],['Savings','/savings','savings'],['Fixed deposit','/fixed-deposit','fixed']].map(([label, path, icon]) => <Link className="quick-action" to={path} key={label}><span><Icon name={icon} size={19} /></span><strong>{label}</strong><i><Icon name="arrow" size={14} /></i></Link>)}</div>
  </>;
}

function StatCard({ label, value, icon, accent }) {
  return <div className="stat-card"><div><span>{label}</span><strong>{value}</strong></div><span className={`stat-icon ${accent}`}><Icon name={icon} size={18} /></span></div>;
}

function TransactionTable({ transactions, admin = false }) {
  if (!transactions.length) return <div className="empty-state"><span>↔</span><strong>No transactions yet</strong><p>Your completed activity will appear here.</p></div>;
  return <div className="table-responsive table-card"><table className="table align-middle mb-0"><thead><tr><th>TRANSACTION</th>{admin && <th>ACCOUNT</th>}<th>REFERENCE</th><th>DATE</th><th>STATUS</th><th className="text-end">AMOUNT</th></tr></thead><tbody>
    {transactions.map((tx) => <tr key={tx._id}><td><div className="tx-name"><span className={`tx-icon ${tx.type === 'DEPOSIT' || tx.type === 'TRANSFER_IN' || tx.type === 'LOAN_DISBURSEMENT' ? 'positive' : ''}`}><Icon name={tx.type === 'DEPOSIT' || tx.type === 'TRANSFER_IN' || tx.type === 'LOAN_DISBURSEMENT' ? 'deposit' : 'transfer'} size={15} /></span><div><strong>{tx.description}</strong><small>{tx.type.replaceAll('_', ' ')}</small></div></div></td>{admin && <td>{tx.user ? `${tx.user.firstName} ${tx.user.lastName}` : '—'}</td>}<td className="reference">{tx.reference}</td><td>{formatDate(tx.createdAt)}</td><td><span className={`status-pill ${tx.status.toLowerCase()}`}>{tx.status}</span></td><td className={`text-end amount ${['DEPOSIT','TRANSFER_IN','LOAN_DISBURSEMENT'].includes(tx.type) ? 'credit' : ''}`}>{['DEPOSIT','TRANSFER_IN','LOAN_DISBURSEMENT'].includes(tx.type) ? '+' : '−'}{currency.format(tx.amount)}</td></tr>)}
  </tbody></table></div>;
}

function Account({ user }) {
  return <><PageHeading eyebrow="MY ACCOUNT" title="Account details" description="Your account information and current status." /><div className="panel account-detail"><div className="detail-emblem">N</div><h2>{user.firstName} {user.lastName}</h2><p className="muted">Nexus everyday account</p><div className="detail-grid">{[['Account number',user.accountNumber],['Email',user.email],['Phone',user.phone],['Date of birth',formatDate(user.dateOfBirth)],['Account type','Personal'],['Status',user.status]].map(([key,value])=><div key={key}><small>{key}</small><strong>{value}</strong></div>)}</div></div></>;
}

function Transactions() {
  const [data, setData] = useState({ transactions: [], page: 1, pages: 1 });
  const [error, setError] = useState('');
  function load(page = 1) { api.get(`/transactions?page=${page}`).then(({ data: result }) => setData(result)).catch((requestError) => setError(getErrorMessage(requestError))); }
  useEffect(() => { load(); }, []);
  return <><PageHeading eyebrow="YOUR ACTIVITY" title="Transactions" description="A complete record of money moving through your account." />{error && <div className="alert alert-danger">{error}</div>}<TransactionTable transactions={data.transactions} /><div className="pagination-row"><span>Page {data.page} of {data.pages}</span><div><button className="btn btn-outline-secondary btn-sm me-2" disabled={data.page <= 1} onClick={() => load(data.page - 1)}>Previous</button><button className="btn btn-outline-secondary btn-sm" disabled={data.page >= data.pages} onClick={() => load(data.page + 1)}>Next</button></div></div></>;
}

function MoneyAction({ title, description, action, endpoint }) {
  const { notice, setNotice, run } = useNotice();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) { event.preventDefault(); const pin = askTransactionPin(); if (!pin) return; setBusy(true); const result = await run(() => api.post(endpoint, { amount: Number(amount), pin })); if (result) setAmount(''); setBusy(false); }
  return <><PageHeading eyebrow="MOVE MONEY" title={title} description={description} /><Notice notice={notice} setNotice={setNotice} /><div className="form-card"><div className="form-card-icon"><Icon name={title === 'Deposit' ? 'deposit' : 'withdraw'} /></div><h2>{action}</h2><p className="muted">Enter an amount in Nigerian naira.</p>{title === 'Deposit' && <div className="alert alert-warning small">This is a simulated deposit request. Your balance will not change until an administrator approves it.</div>}<form onSubmit={submit}><label className="form-label">Amount<AmountInput className="amount-input" required value={amount} onChange={setAmount} placeholder="0.00" /></label><small className="form-text">Maximum transaction ₦100,000,000</small><button className="btn btn-primary w-100 mt-4" disabled={busy}>{busy ? 'Processing…' : action} <span>→</span></button></form></div></>;
}

function Transfer() {
  const { notice, setNotice, run } = useNotice();
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState(null);
  const [busy, setBusy] = useState(false);
  async function lookup() {
    setRecipient(null); setNotice(null);
    try { const { data } = await api.get(`/accounts/recipient/${accountNumber}`); setRecipient(data.recipient); }
    catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); }
  }
  async function submit(event) {
    event.preventDefault(); if (!recipient) return setNotice({ type: 'error', text: 'Verify the recipient account before transferring.' });
    if (!window.confirm(`Transfer ${currency.format(Number(amount))} to ${recipient.firstName} ${recipient.lastName}?`)) return;
    const pin = askTransactionPin(); if (!pin) return;
    setBusy(true);
    const result = await run(() => api.post('/transactions/transfer', { accountNumber, amount: Number(amount), pin }));
    if (result) { setAmount(''); setRecipient(null); setAccountNumber(''); }
    setBusy(false);
  }
  return <><PageHeading eyebrow="MOVE MONEY" title="Transfer" description="Send funds securely to another Nexus account." /><Notice notice={notice} setNotice={setNotice} /><div className="form-card"><div className="form-card-icon"><Icon name="transfer" /></div><h2>Make a transfer</h2><form onSubmit={submit}><label className="form-label">Recipient account number<div className="input-group"><input className="form-control" inputMode="numeric" maxLength="10" value={accountNumber} onChange={(event) => { setAccountNumber(event.target.value.replace(/\D/g, '')); setRecipient(null); }} placeholder="10-digit account number" required /><button className="btn btn-outline-secondary" type="button" disabled={accountNumber.length !== 10} onClick={lookup}>Verify</button></div></label>{recipient && <div className="recipient-confirm"><span className="avatar">{recipient.firstName[0]}{recipient.lastName[0]}</span><div><strong>{recipient.firstName} {recipient.lastName}</strong><small>Verified recipient · {recipient.accountNumber}</small></div><span className="verified">✓</span></div>}<label className="form-label mt-3">Amount<AmountInput className="amount-input" required value={amount} onChange={setAmount} placeholder="0.00" /></label><button className="btn btn-primary w-100 mt-4" disabled={busy || !recipient}>{busy ? 'Processing…' : 'Review and transfer'} <span>→</span></button></form></div></>;
}

function Friends() {
  const { notice, setNotice, run } = useNotice();
  const [data, setData] = useState({ friends: [], incoming: [], outgoing: [] });
  const [requests, setRequests] = useState([]);
  const [email, setEmail] = useState('');
  const [money, setMoney] = useState({ friendId: '', amount: '', note: '' });
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const [friendsResult, requestsResult] = await Promise.all([api.get('/friends'), api.get('/friends/money-requests')]);
      setData(friendsResult.data); setRequests(requestsResult.data.requests);
    } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); }
  }
  useEffect(() => { load(); }, []);
  async function addFriend(event) {
    event.preventDefault(); const result = await run(() => api.post('/friends/requests', { email }));
    if (result) { setEmail(''); load(); }
  }
  async function friendAction(request, status) {
    const result = await run(() => api.patch(`/friends/requests/${request._id}`, { status })); if (result) load();
  }
  async function moneyAction(request, status) {
    if (status === 'PAID' && !window.confirm(`Pay ${currency.format(request.amount)} to ${request.requester.firstName} ${request.requester.lastName}?`)) return;
    const pin = status === 'PAID' ? askTransactionPin() : undefined; if (status === 'PAID' && !pin) return;
    setBusy(true); const result = await run(() => api.patch(`/friends/money-requests/${request._id}`, { status, pin })); if (result) load(); setBusy(false);
  }
  async function sendMoneyRequest(event) {
    event.preventDefault(); const pin = askTransactionPin(); if (!pin) return; const result = await run(() => api.post('/friends/money-requests', { ...money, amount: Number(money.amount), pin }));
    if (result) { setMoney({ friendId: '', amount: '', note: '' }); load(); }
  }
  async function sendToFriend() {
    const friend = data.friends.find((item) => item._id === money.friendId);
    if (!friend || !money.amount) return;
    if (!window.confirm(`Send ${currency.format(Number(money.amount))} to ${fullName(friend)} now?`)) return;
    const pin = askTransactionPin(); if (!pin) return;
    setBusy(true);
    const result = await run(() => api.post('/transactions/transfer', { accountNumber: friend.accountNumber, amount: Number(money.amount), pin }));
    if (result) setMoney({ friendId: '', amount: '', note: '' });
    setBusy(false);
  }
  async function removeFriend(friend) {
    if (!window.confirm(`Remove ${friend.firstName} ${friend.lastName} from your friends?`)) return;
    const result = await run(() => api.delete(`/friends/${friend._id}`)); if (result) load();
  }
  const fullName = (person) => person ? `${person.firstName} ${person.lastName}` : 'Former customer';
  return <>
    <PageHeading eyebrow="YOUR PEOPLE" title="Friends & money" description="Connect with people you know, then send or request money in a few taps." />
    <Notice notice={notice} setNotice={setNotice} />
    <div className="friends-grid">
      <section className="panel friends-panel"><div className="section-heading"><div><span className="eyebrow">YOUR CIRCLE</span><h2>Friends <span className="count-badge">{data.friends.length}</span></h2></div></div>
        <form className="friend-add" onSubmit={addFriend}><label className="form-label">Invite by email<input className="form-control" type="email" required placeholder="friend@example.com" value={email} onChange={(event) => setEmail(event.target.value)} /></label><button className="btn btn-primary" type="submit">Send invite</button></form>
        {data.friends.length ? <div className="friend-list">{data.friends.map((friend) => <div className="friend-row" key={friend._id}><span className="avatar">{friend.firstName[0]}{friend.lastName[0]}</span><div className="friend-name"><strong>{fullName(friend)}</strong><small>{friend.email}</small></div><button className="btn btn-sm btn-outline-secondary" onClick={() => setMoney((current) => ({ ...current, friendId: friend._id }))}>Request</button><button aria-label={`Remove ${fullName(friend)}`} className="icon-button" onClick={() => removeFriend(friend)}>×</button></div>)}</div> : <div className="empty-state"><strong>Your circle starts here</strong><p>Invite a friend by email. They’ll need an active Nexus account.</p></div>}
      </section>
      <section className="form-card money-request-card"><span className="eyebrow">PAY A FRIEND</span><h2>Send or request</h2><p className="muted">Send now, or ask your friend to approve a payment request.</p><form onSubmit={sendMoneyRequest}><label className="form-label">Friend<select className="form-select" required value={money.friendId} onChange={(event) => setMoney({ ...money, friendId: event.target.value })}><option value="">Choose a friend</option>{data.friends.map((friend) => <option key={friend._id} value={friend._id}>{fullName(friend)}</option>)}</select></label><label className="form-label">Amount<AmountInput required value={money.amount} onChange={(amount) => setMoney({ ...money, amount })} placeholder="0.00" /></label><label className="form-label">Note <span className="muted">(optional)</span><input className="form-control" maxLength="160" value={money.note} onChange={(event) => setMoney({ ...money, note: event.target.value })} placeholder="Dinner, tickets…" /></label><button className="btn btn-primary w-100" disabled={!data.friends.length || busy}>Request money <span>→</span></button><button className="btn btn-outline-primary w-100 mt-2" type="button" disabled={!data.friends.length || !money.amount || busy} onClick={sendToFriend}>Send now <span>→</span></button></form></section>
    </div>
    {(data.incoming.length > 0 || data.outgoing.length > 0) && <section className="panel request-panel"><div className="section-heading"><div><span className="eyebrow">CONNECTIONS</span><h2>Friend requests</h2></div></div>{[...data.incoming.map((request) => ({ ...request, incoming: true })), ...data.outgoing.map((request) => ({ ...request, incoming: false }))].map((request) => <div className="request-row" key={request._id}><div><strong>{fullName(request.incoming ? request.from : request.to)}</strong><small>{request.incoming ? 'Wants to connect with you' : 'Invitation sent · awaiting reply'}</small></div>{request.incoming ? <div className="d-flex gap-2"><button className="btn btn-sm btn-primary" onClick={() => friendAction(request, 'ACCEPTED')}>Accept</button><button className="btn btn-sm btn-outline-secondary" onClick={() => friendAction(request, 'DECLINED')}>Decline</button></div> : <span className="status-pill pending">PENDING</span>}</div>)}</section>}
    <section className="panel request-panel"><div className="section-heading"><div><span className="eyebrow">PAYMENTS BETWEEN FRIENDS</span><h2>Money requests</h2></div></div>{requests.length === 0 ? <div className="empty-state"><strong>No requests yet</strong><p>Requests you send or receive will show up here.</p></div> : <div className="money-request-list">{requests.map((request) => { const incoming = String(request.recipient?._id) === String(data.currentUserId); return <div className="money-request-row" key={request._id}><div className="request-symbol">{request.status === 'PAID' ? '✓' : '₦'}</div><div className="money-request-copy"><strong>{request.status === 'PAID' ? 'Paid' : incoming ? 'You owe' : 'You requested'} {currency.format(request.amount)}</strong><small>{request.status === 'PAID' ? `${fullName(request.requester)} · paid` : incoming ? `From ${fullName(request.requester)}` : `To ${fullName(request.recipient)}`}{request.note ? ` · ${request.note}` : ''}</small></div><span className={`status-pill ${request.status.toLowerCase()}`}>{request.status}</span>{request.status === 'PENDING' && incoming && <div className="d-flex gap-2"><button className="btn btn-sm btn-primary" disabled={busy} onClick={() => moneyAction(request, 'PAID')}>Pay</button><button className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => moneyAction(request, 'DECLINED')}>Decline</button></div>}</div>; })}</div>}</section>
  </>;
}

function Bills() {
  const { notice, setNotice, run } = useNotice();
  const [form, setForm] = useState({ category: 'AIRTIME', provider: 'MTN', meterType: 'PREPAID', accountId: '', amount: '' });
  const providers = { AIRTIME: ['MTN','Airtel','Glo','9mobile'], ELECTRICITY: ['IKEDC','EKEDC','AEDC','PHED','BEDC','EEDC','KEDCO','JED'], BETTING: ['Bet9ja','SportyBet','BetKing','1xBet'] };
  function update(key, value) { setForm((current) => ({ ...current, [key]: value, ...(key === 'category' ? { provider: providers[value][0] } : {}) })); }
  async function submit(event) {
    event.preventDefault();
    if (!window.confirm(`Confirm ${form.category.toLowerCase()} payment of ${currency.format(Number(form.amount))}?`)) return;
    const pin = askTransactionPin(); if (!pin) return;
    const result = await run(() => api.post('/products/bills', { ...form, pin }));
    if (result) setForm((current) => ({ ...current, accountId: '', amount: '' }));
  }
  const accountLabel = form.category === 'AIRTIME' ? 'Phone number' : form.category === 'ELECTRICITY' ? 'Meter number' : 'Betting account ID';
  return <><PageHeading eyebrow="PAYMENTS" title="Pay bills" description="Airtime, electricity and betting wallet payments in one place." /><Notice notice={notice} setNotice={setNotice} /><div className="form-card"><div className="bill-tabs">{[['AIRTIME','Airtime'],['ELECTRICITY','Electricity'],['BETTING','Betting']].map(([key,label])=><button key={key} className={form.category === key ? 'selected' : ''} onClick={() => update('category', key)}>{label}</button>)}</div><form onSubmit={submit}><label className="form-label">Provider<select className="form-select" value={form.provider} onChange={(event) => update('provider', event.target.value)}>{providers[form.category].map((item)=><option key={item}>{item}</option>)}</select></label>{form.category === 'ELECTRICITY' && <label className="form-label">Meter type<select className="form-select" value={form.meterType} onChange={(event) => update('meterType', event.target.value)}><option value="PREPAID">Prepaid</option><option value="POSTPAID">Postpaid</option></select></label>}<label className="form-label">{accountLabel}<input className="form-control" required value={form.accountId} onChange={(event) => update('accountId', event.target.value)} placeholder={form.category === 'AIRTIME' ? '080 0000 0000' : 'Enter account number'} /></label><label className="form-label">Amount<AmountInput required value={form.amount} onChange={(amount) => update('amount', amount)} placeholder="0.00" /></label><p className="form-text">Payments in this demo are simulated; no external provider is contacted.</p><button className="btn btn-primary w-100 mt-3">Confirm payment <span>→</span></button></form></div></>;
}

function Loans() {
  const { notice, setNotice, run } = useNotice();
  const [loans, setLoans] = useState([]);
  const [form, setForm] = useState({ amount: '', durationMonths: '12', reason: '' });
  async function load() { try { const { data } = await api.get('/loans'); setLoans(data.loans); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function apply(event) { event.preventDefault(); const result = await run(() => api.post('/loans', { ...form, amount: Number(form.amount) })); if (result) { setForm({ amount: '', durationMonths: '12', reason: '' }); load(); } }
  async function repay(loan) { const pin = askTransactionPin(); if (!pin) return; const result = await run(() => api.post(`/loans/${loan._id}/repay`, { amount: loan.outstandingBalance, pin })); if (result) load(); }
  return <><PageHeading eyebrow="BORROWING" title="Loans" description="Apply for support and track repayments from one place." /><Notice notice={notice} setNotice={setNotice} /><div className="split-layout"><div className="form-card"><h2>Apply for a loan</h2><p className="muted">Applications are reviewed by our banking team.</p><form onSubmit={apply}><label className="form-label">Requested amount<AmountInput required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} placeholder="0.00" /></label><label className="form-label">Repayment duration<select className="form-select" value={form.durationMonths} onChange={(event) => setForm({ ...form, durationMonths: event.target.value })}>{[3,6,9,12,18,24,36,48,60].map((month)=><option key={month} value={month}>{month} months</option>)}</select></label><label className="form-label">Reason<textarea className="form-control" rows="3" maxLength="500" required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} placeholder="Tell us what you need the loan for" /></label><button className="btn btn-primary w-100">Submit application</button></form></div><div><h2 className="subheading">Your applications</h2>{loans.length === 0 ? <div className="empty-state">No loan applications yet.</div> : loans.map((loan)=><div className="loan-card" key={loan._id}><div className="d-flex justify-content-between"><strong>{currency.format(loan.amount)}</strong><span className={`status-pill ${loan.status.toLowerCase()}`}>{loan.status}</span></div><p>{loan.durationMonths} months · {loan.reason}</p>{loan.status === 'APPROVED' && <><small>Outstanding balance · {currency.format(loan.outstandingBalance)}</small><button className="btn btn-sm btn-outline-primary d-block mt-3" onClick={() => repay(loan)}>Repay in full</button></>}</div>)}</div></div></>;
}

function Savings() {
  const { notice, setNotice, run } = useNotice();
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ name: '', targetAmount: '', contributionAmount: '', frequency: 'MONTHLY' });
  async function load() { try { const { data } = await api.get('/products/savings'); setPlans(data.plans); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function create(event) { event.preventDefault(); const result = await run(() => api.post('/products/savings', { ...form, targetAmount: Number(form.targetAmount), contributionAmount: Number(form.contributionAmount) })); if (result) { setForm({ name: '', targetAmount: '', contributionAmount: '', frequency: 'MONTHLY' }); load(); } }
  async function contribute(plan) { const pin = askTransactionPin(); if (!pin) return; const result = await run(() => api.post(`/products/savings/${plan._id}/contribute`, { pin })); if (result) load(); }
  return <><PageHeading eyebrow="SAVE WITH PURPOSE" title="Savings plans" description="Set a goal, build a habit, and track every contribution." /><Notice notice={notice} setNotice={setNotice} /><div className="split-layout"><div className="form-card"><h2>Create a savings plan</h2><form onSubmit={create}><label className="form-label">Plan name<input className="form-control" required maxLength="80" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. New laptop" /></label><label className="form-label">Savings target<AmountInput required value={form.targetAmount} onChange={(targetAmount) => setForm({ ...form, targetAmount })} /></label><label className="form-label">Contribution amount<AmountInput required value={form.contributionAmount} onChange={(contributionAmount) => setForm({ ...form, contributionAmount })} /></label><label className="form-label">Frequency<select className="form-select" value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value })}><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label><button className="btn btn-primary w-100">Create plan</button></form></div><div><h2 className="subheading">Your plans</h2>{plans.length === 0 ? <div className="empty-state">Your savings plans will appear here.</div> : plans.map((plan)=><div className="product-card" key={plan._id}><div className="d-flex justify-content-between"><strong>{plan.name}</strong><span className={`status-pill ${plan.status.toLowerCase()}`}>{plan.status}</span></div><p>{currency.format(plan.savedAmount)} saved of {currency.format(plan.targetAmount)}</p><div className="progress"><div className="progress-bar" style={{ width: `${Math.min(100, plan.savedAmount / plan.targetAmount * 100)}%` }} /></div><small>{plan.frequency.toLowerCase()} · {currency.format(plan.contributionAmount)} contribution</small>{plan.status === 'ACTIVE' && <button className="btn btn-sm btn-outline-primary d-block mt-3" onClick={() => contribute(plan)}>Add contribution</button>}</div>)}</div></div></>;
}

function FixedDeposits() {
  const { notice, setNotice, run } = useNotice();
  const [deposits, setDeposits] = useState([]);
  const [form, setForm] = useState({ amount: '', durationMonths: '3' });
  async function load() { try { const { data } = await api.get('/products/fixed-deposits'); setDeposits(data.fixedDeposits); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function create(event) { event.preventDefault(); const pin = askTransactionPin(); if (!pin) return; const result = await run(() => api.post('/products/fixed-deposits', { ...form, amount: Number(form.amount), durationMonths: Number(form.durationMonths), pin })); if (result) { setForm({ amount: '', durationMonths: '3' }); load(); } }
  async function claim(deposit) { const result = await run(() => api.post(`/products/fixed-deposits/${deposit._id}/claim`)); if (result) load(); }
  return <><PageHeading eyebrow="GROW YOUR MONEY" title="Fixed deposits" description="Set funds aside for a defined term. Your deposit becomes claimable at maturity." /><Notice notice={notice} setNotice={setNotice} /><div className="split-layout"><div className="form-card"><h2>Start a fixed deposit</h2><form onSubmit={create}><label className="form-label">Deposit amount<AmountInput required value={form.amount} onChange={(amount) => setForm({ ...form, amount })} /></label><label className="form-label">Term<select className="form-select" value={form.durationMonths} onChange={(event) => setForm({ ...form, durationMonths: event.target.value })}>{[1,3,6,9,12,18,24,36,48,60].map((month)=><option value={month} key={month}>{month} months</option>)}</select></label><div className="alert alert-info small">No interest rate is configured for this demo. Funds remain locked until maturity.</div><button className="btn btn-primary w-100">Create fixed deposit</button></form></div><div><h2 className="subheading">Your deposits</h2>{deposits.length === 0 ? <div className="empty-state">Your fixed deposits will appear here.</div> : deposits.map((deposit)=><div className="product-card" key={deposit._id}><div className="d-flex justify-content-between"><strong>{currency.format(deposit.amount)}</strong><span className={`status-pill ${deposit.status.toLowerCase()}`}>{deposit.status}</span></div><p>{deposit.durationMonths} months · matures {formatDate(deposit.maturityDate)}</p>{deposit.status === 'ACTIVE' && new Date(deposit.maturityDate) <= new Date() && <button className="btn btn-sm btn-outline-primary" onClick={() => claim(deposit)}>Claim deposit</button>}</div>)}</div></div></>;
}

function Settings({ user, onUser }) {
  const { notice, setNotice, run } = useNotice();
  const [form, setForm] = useState({ firstName: user.firstName, lastName: user.lastName, phone: user.phone });
  const [pinForm, setPinForm] = useState({ currentPin: '', pin: '', confirmPin: '' });
  async function save(event) { event.preventDefault(); const result = await run(() => api.patch('/auth/me', form)); if (result) onUser(result.user); }
  async function savePin(event) {
    event.preventDefault();
    if (!/^\d{4}$/.test(pinForm.pin)) return setNotice({ type: 'error', text: 'PIN must be exactly four digits.' });
    if (pinForm.pin !== pinForm.confirmPin) return setNotice({ type: 'error', text: 'PIN entries do not match.' });
    const result = await run(() => api.put('/auth/me/pin', { currentPin: pinForm.currentPin, pin: pinForm.pin }));
    if (result) setPinForm({ currentPin: '', pin: '', confirmPin: '' });
  }
  return <><PageHeading eyebrow="PREFERENCES" title="Settings" description="Keep your personal details and transaction security up to date." /><Notice notice={notice} setNotice={setNotice} /><div className="settings-grid"><div className="form-card"><h2>Personal information</h2><form onSubmit={save}><label className="form-label">Email address<input className="form-control" value={user.email} disabled /></label><label className="form-label">First name<input className="form-control" required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></label><label className="form-label">Last name<input className="form-control" required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></label><label className="form-label">Phone number<input className="form-control" required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><button className="btn btn-primary w-100">Save changes</button></form></div><div className="form-card"><div className="form-card-icon"><Icon name="settings" /></div><h2>Transaction PIN</h2><p className="muted">Set a 4-digit PIN. You’ll enter it when sending money or paying bills.</p><form onSubmit={savePin}>{pinForm.currentPin !== undefined && <label className="form-label">Current PIN (only when changing an existing PIN)<input className="form-control" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength="4" autoComplete="off" value={pinForm.currentPin} onChange={(event) => setPinForm({ ...pinForm, currentPin: event.target.value.replace(/\D/g, '').slice(0, 4) })} /></label>}<label className="form-label">New 4-digit PIN<input className="form-control" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength="4" required value={pinForm.pin} onChange={(event) => setPinForm({ ...pinForm, pin: event.target.value.replace(/\D/g, '').slice(0, 4) })} /></label><label className="form-label">Confirm PIN<input className="form-control" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength="4" required value={pinForm.confirmPin} onChange={(event) => setPinForm({ ...pinForm, confirmPin: event.target.value.replace(/\D/g, '').slice(0, 4) })} /></label><button className="btn btn-primary w-100">Save transaction PIN</button></form></div></div></>;
}

function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/overview').then(({ data }) => setStats(data.stats)).catch((requestError) => setError(getErrorMessage(requestError))); }, []);
  return <><PageHeading eyebrow="ADMINISTRATION" title="Bank overview" description="Monitor the activity and health of your banking platform." />{error && <div className="alert alert-danger">{error}</div>}<div className="stat-grid admin-stats"><StatCard label="Registered customers" value={stats?.users ?? '—'} icon="♙" accent="mint" /><StatCard label="Transactions" value={stats?.transactions ?? '—'} icon="↔" accent="blue" /><StatCard label="Pending loan requests" value={stats?.pendingLoans ?? '—'} icon="⌛" accent="sand" /><StatCard label="Savings plans" value={stats?.savingsPlans ?? '—'} icon="◈" accent="mint" /><StatCard label="Fixed deposits" value={stats?.fixedDeposits ?? '—'} icon="▣" accent="blue" /></div><div className="section-heading"><div><span className="eyebrow">TRANSACTION VOLUME</span><h2>By transaction type</h2></div></div><div className="panel volume-list">{(stats?.volume || []).map((item)=><div className="volume-row" key={item._id}><strong>{item._id.replaceAll('_',' ')}</strong><span>{item.count} transactions</span><b>{currency.format(item.totalAmount)}</b></div>)}</div></>;
}

function AdminUsers() {
  const { notice, setNotice, run } = useNotice();
  const [users, setUsers] = useState([]);
  async function load() { try { const { data } = await api.get('/admin/users'); setUsers(data.users); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function changeStatus(user, status) { const result = await run(() => api.patch(`/admin/users/${user._id}/status`, { status })); if (result) load(); }
  return <><PageHeading eyebrow="ADMINISTRATION" title="Customers" description="Review account information and manage customer access." /><Notice notice={notice} setNotice={setNotice} /><div className="table-responsive table-card"><table className="table align-middle mb-0"><thead><tr><th>CUSTOMER</th><th>ACCOUNT</th><th>EMAIL</th><th>BALANCE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{users.map((user)=><tr key={user._id}><td><strong>{user.firstName} {user.lastName}</strong></td><td>{user.accountNumber}</td><td>{user.email}</td><td>{currency.format(user.balance)}</td><td><span className={`status-pill ${user.status.toLowerCase()}`}>{user.status}</span></td><td><select className="form-select form-select-sm" value={user.status} onChange={(event) => changeStatus(user,event.target.value)}>{['ACTIVE','SUSPENDED','DEACTIVATED'].map((status)=><option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table>{users.length === 0 && <div className="empty-state">No customers found.</div>}</div></>;
}

function AdminTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/transactions').then(({ data }) => setTransactions(data.transactions)).catch((requestError) => setError(getErrorMessage(requestError))); }, []);
  return <><PageHeading eyebrow="ADMINISTRATION" title="All transactions" description="Recent platform-wide transaction activity." />{error && <div className="alert alert-danger">{error}</div>}<TransactionTable transactions={transactions} admin /></>;
}

function AdminDeposits() {
  const { notice, setNotice, run } = useNotice();
  const [deposits, setDeposits] = useState([]);
  async function load() { try { const { data } = await api.get('/admin/deposits'); setDeposits(data.deposits); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function review(deposit, status) { const result = await run(() => api.patch(`/admin/deposits/${deposit._id}`, { status })); if (result) load(); }
  return <><PageHeading eyebrow="ADMINISTRATION" title="Deposit approvals" description="Review simulated deposit requests. Approval credits the customer’s balance." /><Notice notice={notice} setNotice={setNotice} />{deposits.length === 0 ? <div className="empty-state"><strong>No pending deposit requests</strong><p>New requests will appear here for review.</p></div> : <div className="loan-list">{deposits.map((deposit) => <div className="loan-card" key={deposit._id}><div className="d-flex justify-content-between align-items-start"><div><strong>{deposit.user?.firstName} {deposit.user?.lastName}</strong><small className="d-block muted">{deposit.user?.email} · {deposit.user?.accountNumber}</small></div><span className="status-pill pending">PENDING</span></div><h3>{currency.format(deposit.amount)}</h3><small>Requested {formatDate(deposit.createdAt)} · {deposit.reference}</small><div className="mt-3 d-flex gap-2"><button className="btn btn-sm btn-primary" onClick={() => review(deposit, 'SUCCESS')}>Approve and credit</button><button className="btn btn-sm btn-outline-danger" onClick={() => review(deposit, 'FAILED')}>Reject</button></div></div>)}</div>}</>;
}

function AdminLoans() {
  const { notice, setNotice, run } = useNotice();
  const [loans, setLoans] = useState([]);
  async function load() { try { const { data } = await api.get('/admin/loans'); setLoans(data.loans); } catch (error) { setNotice({ type: 'error', text: getErrorMessage(error) }); } }
  useEffect(() => { load(); }, []);
  async function review(loan, status) { const result = await run(() => api.patch(`/admin/loans/${loan._id}`, { status })); if (result) load(); }
  return <><PageHeading eyebrow="ADMINISTRATION" title="Loan requests" description="Review applications and approve or reject pending loans." /><Notice notice={notice} setNotice={setNotice} />{loans.length === 0 ? <div className="empty-state">No loan applications to review.</div> : <div className="loan-list">{loans.map((loan)=><div className="loan-card" key={loan._id}><div className="d-flex justify-content-between"><div><strong>{loan.user?.firstName} {loan.user?.lastName}</strong><small className="d-block muted">{loan.user?.accountNumber} · {loan.durationMonths} months</small></div><span className={`status-pill ${loan.status.toLowerCase()}`}>{loan.status}</span></div><h3>{currency.format(loan.amount)}</h3><p>{loan.reason}</p><small>Applied {formatDate(loan.createdAt)}</small>{loan.status === 'PENDING' && <div className="mt-3 d-flex gap-2"><button className="btn btn-sm btn-primary" onClick={() => review(loan,'APPROVED')}>Approve & disburse</button><button className="btn btn-sm btn-outline-danger" onClick={() => review(loan,'REJECTED')}>Reject</button></div>}</div>)}</div>}</>;
}

function AdminProducts() {
  const [data, setData] = useState({ savingsPlans: [], fixedDeposits: [] });
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/products').then(({ data: result }) => setData(result)).catch((requestError) => setError(getErrorMessage(requestError))); }, []);
  return <><PageHeading eyebrow="ADMINISTRATION" title="Savings & deposits" description="Monitor customer savings goals and fixed deposit accounts." />{error && <div className="alert alert-danger">{error}</div>}<h2 className="subheading">Savings plans</h2><div className="table-responsive table-card"><table className="table align-middle mb-0"><thead><tr><th>CUSTOMER</th><th>PLAN</th><th>SAVED</th><th>TARGET</th><th>STATUS</th></tr></thead><tbody>{data.savingsPlans.map((plan)=><tr key={plan._id}><td>{plan.user?.firstName} {plan.user?.lastName}</td><td>{plan.name}</td><td>{currency.format(plan.savedAmount)}</td><td>{currency.format(plan.targetAmount)}</td><td><span className={`status-pill ${plan.status.toLowerCase()}`}>{plan.status}</span></td></tr>)}</tbody></table></div><h2 className="subheading mt-4">Fixed deposits</h2><div className="table-responsive table-card"><table className="table align-middle mb-0"><thead><tr><th>CUSTOMER</th><th>AMOUNT</th><th>TERM</th><th>MATURITY DATE</th><th>STATUS</th></tr></thead><tbody>{data.fixedDeposits.map((deposit)=><tr key={deposit._id}><td>{deposit.user?.firstName} {deposit.user?.lastName}</td><td>{currency.format(deposit.amount)}</td><td>{deposit.durationMonths} months</td><td>{formatDate(deposit.maturityDate)}</td><td><span className={`status-pill ${deposit.status.toLowerCase()}`}>{deposit.status}</span></td></tr>)}</tbody></table></div></>;
}

export default App;
