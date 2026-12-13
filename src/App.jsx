import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, Search, Moon, Sun, Menu, X, UserRound, LogIn, LogOut,
  Library, Heart, Newspaper, Image, Headphones, Film, LayoutDashboard,
  Plus, Check, Clock3, BookCheck, ArrowUpLeft, ShieldCheck, UploadCloud
} from 'lucide-react'
import { supabase, isConfigured } from './supabase'

const channels = [
  { label: 'کانال تلگرام', url: 'https://t.me/YOUR_CHANNEL' },
  { label: 'کانال ایتا', url: 'https://eitaa.com/YOUR_CHANNEL' },
  { label: 'کانال بله', url: 'https://ble.ir/YOUR_CHANNEL' },
]
const sampleBooks = [
  { id: 'demo-1', title: 'قصه‌های خوب برای بچه‌های خوب', author: 'مهدی آذریزدی', category: 'ادبیات', available: true, description: 'مجموعه‌ای دوست‌داشتنی از بازنویسی قصه‌های کهن.' },
  { id: 'demo-2', title: 'شازده کوچولو', author: 'آنتوان دو سنت‌اگزوپری', category: 'داستان', available: true, description: 'داستانی ماندگار درباره دوستی، عشق و نگاه کودکانه.' },
  { id: 'demo-3', title: 'ملت عشق', author: 'الیف شافاک', category: 'رمان', available: false, description: 'روایتی داستانی درباره عشق و تحول درونی.' },
  { id: 'demo-4', title: 'انسان در جستجوی معنا', author: 'ویکتور فرانکل', category: 'روان‌شناسی', available: true, description: 'نگاهی عمیق به معنای زندگی و امید.' },
]
const demoNews = [
  { id: 1, title: 'به کتابخانه مردمی ایران خوش آمدید', body: 'سامانه جدید کتابخانه با هدف دسترسی آسان‌تر به کتاب‌ها و خدمات فرهنگی راه‌اندازی شده است.', created_at: new Date().toISOString() },
  { id: 2, title: 'ثبت درخواست امانت به‌صورت آنلاین', body: 'اعضا می‌توانند کتاب موردنظرشان را در سایت جست‌وجو و درخواست امانت ثبت کنند.', created_at: new Date().toISOString() },
]
const date = value => value ? new Date(value).toLocaleDateString('fa-IR') : '—'

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') !== 'light')
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [books, setBooks] = useState(sampleBooks)
  const [news, setNews] = useState(demoNews)
  const [loans, setLoans] = useState([])
  const [media, setMedia] = useState([])
  const [query, setQuery] = useState('')
  const [page, setPage] = useState('home')
  const [modal, setModal] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [authMode, setAuthMode] = useState('login')

  useEffect(() => {
    localStorage.setItem('theme', dark ? 'dark' : 'light')
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!isConfigured) return
    if (user) loadPrivateData()
    else { setProfile(null); setLoans([]) }
  }, [user])

  useEffect(() => {
    if (!isConfigured) return
    loadPublicData()
  }, [])

  async function loadPublicData() {
    const [b, n, m] = await Promise.all([
      supabase.from('books').select('*').order('created_at', { ascending: false }),
      supabase.from('news').select('*').eq('published', true).order('created_at', { ascending: false }),
      supabase.from('media').select('*').eq('published', true).order('created_at', { ascending: false })
    ])
    if (!b.error && b.data) setBooks(b.data)
    if (!n.error && n.data) setNews(n.data)
    if (!m.error && m.data) setMedia(m.data)
  }

  async function loadPrivateData() {
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    setProfile(p || null)
    let loanQuery = supabase.from('loans').select('*, books(title, author)').order('created_at', { ascending: false })
    if (!['admin', 'manager'].includes(p?.role)) loanQuery = loanQuery.eq('member_id', user.id)
    const { data: l } = await loanQuery
    setLoans(l || [])
  }

  async function signOut() {
    await supabase.auth.signOut()
    setPage('home')
    setNotice('با موفقیت خارج شدید.')
  }

  async function requestLoan(book) {
    if (!user) { setAuthMode('login'); setModal('auth'); return }
    if (!isConfigured || String(book.id).startsWith('demo-')) { setNotice('برای ثبت امانت، ابتدا اتصال پایگاه داده را طبق راهنما فعال کنید.'); return }
    setBusy(true)
    const { error } = await supabase.from('loans').insert({ member_id: user.id, book_id: book.id, status: 'pending' })
    setBusy(false)
    setNotice(error ? error.message : 'درخواست امانت شما برای بررسی مدیر ثبت شد.')
    if (!error) loadPrivateData()
  }

  const filteredBooks = useMemo(() => books.filter(b =>
    `${b.title} ${b.author || ''} ${b.category || ''}`.toLowerCase().includes(query.toLowerCase())
  ), [books, query])
  const isAdmin = ['admin', 'manager'].includes(profile?.role)

  async function authSubmit(e) {
    e.preventDefault()
    if (!isConfigured) { setNotice('ابتدا فایل .env را با اطلاعات پروژه Supabase تکمیل کنید.'); return }
    const form = new FormData(e.currentTarget)
    const phone = String(form.get('phone') || '').trim()
    const password = String(form.get('password') || '')
    const fullName = String(form.get('fullName') || '').trim()
    setBusy(true)
    let result
    if (authMode === 'signup') {
      result = await supabase.auth.signUp({ phone, password, options: { data: { full_name: fullName } } })
      if (!result.error && result.data.user) {
        await supabase.from('profiles').upsert({ id: result.data.user.id, full_name: fullName, phone, role: 'member' })
        setNotice('ثبت‌نام انجام شد. اگر تأیید شماره در تنظیمات فعال باشد، کد تأیید لازم است.')
      }
    } else result = await supabase.auth.signInWithPassword({ phone, password })
    setBusy(false)
    if (result.error) setNotice(result.error.message)
    else { setModal(''); setNotice(authMode === 'login' ? 'خوش آمدید.' : 'حساب کاربری ایجاد شد.'); }
  }

  async function adminAction(table, payload, id) {
    if (!isAdmin) return
    setBusy(true)
    const result = id
      ? await supabase.from(table).update(payload).eq('id', id)
      : await supabase.from(table).insert(payload)
    setBusy(false)
    setNotice(result.error?.message || 'تغییرات ذخیره شد.')
    loadPublicData()
    if (user) loadPrivateData()
  }

  async function uploadMedia(e) {
    const file = e.target.files?.[0]
    if (!file || !isConfigured || !isAdmin) return
    setBusy(true)
    const path = `${user.id}/${Date.now()}-${file.name.replaceAll(' ', '-')}`
    const { error: uploadError } = await supabase.storage.from('library-media').upload(path, file)
    if (!uploadError) {
      const { data } = supabase.storage.from('library-media').getPublicUrl(path)
      await supabase.from('media').insert({ title: file.name, file_url: data.publicUrl, media_type: file.type.startsWith('video') ? 'video' : file.type.startsWith('audio') ? 'audio' : 'image', published: true, uploaded_by: user.id })
    }
    setBusy(false)
    setNotice(uploadError?.message || 'فایل بارگذاری شد.')
    loadPublicData()
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={() => setPage('home')}>
        <span className="brand-mark"><BookOpen size={25}/></span>
        <span><b>کتابخانه مردمی ایران</b><small>دانایی، برای همه</small></span>
      </a>
      <nav className={mobileMenu ? 'nav open' : 'nav'}>
        {[
          ['home', 'خانه', Library], ['books', 'کتاب‌ها', BookOpen], ['media', 'رسانه‌ها', Film],
          ['news', 'اخبار', Newspaper], ...(user ? [['account', 'حساب من', UserRound]] : []),
          ...(isAdmin ? [['admin', 'مدیریت', LayoutDashboard]] : [])
        ].map(([key, label, Icon]) => <button key={key} className={page === key ? 'nav-link active' : 'nav-link'} onClick={() => {setPage(key);setMobileMenu(false)}}><Icon size={16}/>{label}</button>)}
      </nav>
      <div className="top-actions">
        <button className="icon-btn" aria-label="تغییر تم" onClick={() => setDark(!dark)}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
        {user ? <button className="login-btn" onClick={signOut}><LogOut size={16}/> خروج</button> : <button className="login-btn" onClick={() => setModal('auth')}><LogIn size={16}/> ورود / عضویت</button>}
        <button className="icon-btn mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X/> : <Menu/>}</button>
      </div>
    </header>

    {!isConfigured && <div className="setup-banner"><ShieldCheck size={18}/> نسخه نمایشی فعال است. برای ورود واقعی، ثبت‌نام و امانت‌دهی، تنظیمات Supabase را طبق فایل README انجام دهید.</div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}

    <main>
      {page === 'home' && <>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><span className="pulse"/> دروازه‌ای به دنیای دانایی</span>
            <h1>هر کتاب،<br/><em>یک جهان تازه</em></h1>
            <p>در کتابخانه مردمی ایران، کتاب مورد علاقه‌ات را پیدا کن، آنلاین درخواست امانت بده و در مسیر یادگیری قدم بردار.</p>
            <div className="hero-actions"><button className="primary-btn" onClick={() => setPage('books')}>جست‌وجوی کتاب‌ها <ArrowUpLeft size={17}/></button><button className="secondary-btn" onClick={() => {setAuthMode('signup');setModal('auth')}}>عضویت در کتابخانه</button></div>
            <div className="hero-stats"><div><b>{books.length.toLocaleString('fa-IR')}+</b><small>عنوان کتاب</small></div><i/><div><b>همگانی</b><small>برای همه علاقه‌مندان</small></div><i/><div><b>۲۴/۷</b><small>دسترسی آنلاین</small></div></div>
          </div>
          <div className="hero-art"><div className="art-glow"/><div className="book-stack"><div className="book book-one"><span>دانایی</span><small>راهی به فردا</small></div><div className="book book-two"><span>قصه‌های خوب</span><small>برای همه</small></div><div className="book book-three"><span>جهان اندیشه</span><small>کتابخانه مردمی ایران</small></div></div><div className="floating-note"><BookOpen size={17}/><span>شروع یک ماجرای تازه</span></div></div>
        </section>
        <section className="quick-strip">
          <div><BookCheck/><span><b>امانت آسان</b><small>درخواست آنلاین کتاب</small></span></div>
          <div><UserRound/><span><b>حساب شخصی</b><small>سوابق امانت شما</small></span></div>
          <div><Headphones/><span><b>رسانه‌های فرهنگی</b><small>صوت، تصویر و ویدئو</small></span></div>
          <div><Heart/><span><b>کتاب‌های محبوب</b><small>پیشنهاد برای مطالعه</small></span></div>
        </section>
        <section className="section">
          <SectionHeading kicker="پیشنهاد کتابخانه" title="کتاب‌های منتخب" action="مشاهده همه" onAction={() => setPage('books')}/>
          <div className="book-grid">{books.slice(0, 4).map((book, i) => <BookCard key={book.id} book={book} index={i} onBorrow={requestLoan}/>)}</div>
        </section>
        <section className="section news-section">
          <SectionHeading kicker="از کتابخانه چه خبر؟" title="تازه‌ترین اطلاعیه‌ها" action="همه اخبار" onAction={() => setPage('news')}/>
          <div className="news-grid">{news.slice(0, 2).map(item => <article className="news-card" key={item.id}><span className="news-date">{date(item.created_at)}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>
        </section>
      </>}

      {page === 'books' && <section className="section page-section"><SectionHeading kicker="گنجینه کتابخانه" title="کتاب‌ها را کشف کن" /><div className="search-box"><Search/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="نام کتاب، نویسنده یا دسته‌بندی را جست‌وجو کن..."/></div><div className="book-grid">{filteredBooks.map((book, i) => <BookCard key={book.id} book={book} index={i} onBorrow={requestLoan}/>)}</div>{!filteredBooks.length && <p className="empty">کتابی با این مشخصات پیدا نشد.</p>}</section>}

      {page === 'media' && <section className="section page-section"><SectionHeading kicker="رسانه‌های کتابخانه" title="صوت، تصویر و ویدئو"/><div className="media-grid">{media.map(item => <article className="media-card" key={item.id}>{item.media_type === 'video' ? <video src={item.file_url} controls/> : item.media_type === 'audio' ? <div className="audio-cover"><Headphones size={38}/><audio src={item.file_url} controls/></div> : <img src={item.file_url} alt={item.title}/>}<b>{item.title}</b></article>)}</div>{!media.length && <div className="empty large"><Image size={34}/>هنوز محتوای رسانه‌ای منتشر نشده است.</div>}</section>}

      {page === 'news' && <section className="section page-section"><SectionHeading kicker="همراه کتابخانه بمانید" title="اخبار و اطلاعیه‌ها"/><div className="news-grid">{news.map(item => <article className="news-card" key={item.id}><span className="news-date">{date(item.created_at)}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></section>}

      {page === 'account' && <section className="section page-section"><SectionHeading kicker="فضای شخصی شما" title="حساب کاربری"/><div className="account-card"><div className="avatar"><UserRound/></div><div><h3>{profile?.full_name || user?.user_metadata?.full_name || 'عضو کتابخانه'}</h3><p>{user?.phone || user?.email}</p><span className="role-pill">{profile?.role === 'admin' || profile?.role === 'manager' ? 'مدیر' : 'عضو کتابخانه'}</span></div></div><h3 className="subheading">سوابق امانت من</h3><div className="table-wrap"><table><thead><tr><th>عنوان کتاب</th><th>وضعیت</th><th>تاریخ درخواست</th><th>موعد بازگشت</th></tr></thead><tbody>{loans.map(l => <tr key={l.id}><td>{l.books?.title || 'کتاب'}</td><td><span className={`status ${l.status}`}>{loanStatus(l.status)}</span></td><td>{date(l.created_at)}</td><td>{date(l.due_date)}</td></tr>)}</tbody></table>{!loans.length && <p className="empty">هنوز سابقه امانتی برای شما ثبت نشده است.</p>}</div><div className="channel-box"><h3>به جمع همراهان ما بپیوندید</h3><p>برای دریافت تازه‌ترین خبرها و برنامه‌های فرهنگی، عضو کانال‌های کتابخانه شوید.</p><div className="channel-links">{channels.map(c => <a key={c.label} href={c.url} target="_blank" rel="noreferrer">{c.label}<ArrowUpLeft size={14}/></a>)}</div></div></section>}

      {page === 'admin' && isAdmin && <AdminPanel books={books} loans={loans} onSave={adminAction} onUpload={uploadMedia} busy={busy} />}
    </main>

    <footer><div className="footer-brand"><span className="brand-mark"><BookOpen/></span><div><b>کتابخانه مردمی ایران</b><small>دانایی، برای همه</small></div></div><p>خانه‌ای برای کتاب، اندیشه و گفت‌وگو</p><span className="copyright">© تمامی حقوق برای کتابخانه مردمی ایران محفوظ است.</span></footer>

    {modal === 'auth' && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal('')}><form className="auth-modal" onSubmit={authSubmit}><button type="button" className="modal-close" onClick={() => setModal('')}><X/></button><div className="modal-icon"><BookOpen/></div><h2>{authMode === 'login' ? 'به کتابخانه خوش آمدید' : 'عضویت در کتابخانه'}</h2><p>برای استفاده از خدمات کتابخانه وارد حساب خود شوید.</p><div className="auth-tabs"><button type="button" className={authMode === 'login' ? 'selected' : ''} onClick={() => setAuthMode('login')}>ورود</button><button type="button" className={authMode === 'signup' ? 'selected' : ''} onClick={() => setAuthMode('signup')}>ثبت‌نام</button></div>{authMode === 'signup' && <label>نام و نام خانوادگی<input name="fullName" required placeholder="نام کامل شما"/></label>}<label>شماره موبایل<input name="phone" type="tel" required placeholder="مثلاً 09123456789" autoComplete="tel"/></label><label>رمز عبور<input name="password" type="password" required minLength="8" placeholder="حداقل ۸ کاراکتر" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}/></label><button className="primary-btn full" disabled={busy}>{busy ? 'در حال انجام...' : authMode === 'login' ? 'ورود به حساب' : 'ایجاد حساب کاربری'}</button>{authMode === 'signup' && <div className="inline-channels">پس از عضویت، کانال‌های رسمی کتابخانه را دنبال کنید: {channels.map(c => <a key={c.label} href={c.url} target="_blank" rel="noreferrer">{c.label}</a>)}</div>}</form></div>}
  </div>
}

function SectionHeading({ kicker, title, action, onAction }) {
  return <div className="section-heading"><div><span className="kicker">{kicker}</span><h2>{title}</h2></div>{action && <button className="text-action" onClick={onAction}>{action}<ArrowUpLeft size={16}/></button>}</div>
}
function BookCard({ book, index, onBorrow }) {
  return <article className="book-card"><div className={`book-cover cover-${index % 4}`}><BookOpen size={34}/><span>{book.category || 'کتاب'}</span><b>{book.title}</b><small>کتابخانه مردمی ایران</small></div><div className="book-info"><span className="category">{book.category || 'عمومی'}</span><h3>{book.title}</h3><p>{book.author || 'نویسنده نامشخص'}</p><div className="book-bottom"><span className={book.available ? 'available' : 'unavailable'}><i/>{book.available ? 'موجود' : 'امانت داده شده'}</span><button disabled={!book.available} onClick={() => onBorrow(book)} title="درخواست امانت"><ArrowUpLeft size={17}/></button></div></div></article>
}
function loanStatus(s) {
  return ({ pending: 'در انتظار تأیید', approved: 'تأیید شده', borrowed: 'در امانت', returned: 'بازگردانده شده', rejected: 'رد شده' })[s] || s
}
function AdminPanel({ books, loans, onSave, onUpload, busy }) {
  const [tab, setTab] = useState('loans')
  const [bookForm, setBookForm] = useState({ title: '', author: '', category: '', description: '' })
  const [newsForm, setNewsForm] = useState({ title: '', body: '' })
  return <section className="section page-section"><SectionHeading kicker="مدیریت سامانه" title="پنل مدیریت کتابخانه"/><div className="admin-tabs">{[['loans','درخواست‌های امانت'],['books','افزودن کتاب'],['news','انتشار خبر'],['media','بارگذاری رسانه']].map(([k,v]) => <button className={tab === k ? 'active' : ''} key={k} onClick={() => setTab(k)}>{v}</button>)}</div>
    {tab === 'loans' && <div className="table-wrap"><table><thead><tr><th>عضو</th><th>کتاب</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{loans.map(l => <tr key={l.id}><td>{l.member_id.slice(0,8)}…</td><td>{l.books?.title}</td><td>{loanStatus(l.status)}</td><td><div className="table-actions"><button onClick={() => onSave('loans', { status: 'approved' }, l.id)}>تأیید</button><button onClick={() => onSave('loans', { status: 'borrowed', borrowed_at: new Date().toISOString() }, l.id)}>تحویل کتاب</button><button onClick={() => onSave('loans', { status: 'returned', returned_at: new Date().toISOString() }, l.id)}>ثبت بازگشت</button><button onClick={() => onSave('loans', { status: 'rejected' }, l.id)}>رد</button></div></td></tr>)}</tbody></table>{!loans.length && <p className="empty">درخواستی برای نمایش وجود ندارد. (این فهرست در نسخه اولیه فقط درخواست‌های عضو واردشده را نشان می‌دهد.)</p>}</div>}
    {tab === 'books' && <form className="admin-form" onSubmit={e => {e.preventDefault();onSave('books', { ...bookForm, available: true });setBookForm({ title:'',author:'',category:'',description:'' })}}><h3>افزودن کتاب جدید</h3>{[['title','عنوان کتاب'],['author','نویسنده'],['category','دسته‌بندی'],['description','توضیحات']].map(([k,l]) => <label key={k}>{l}<input required={k === 'title'} value={bookForm[k]} onChange={e => setBookForm({...bookForm,[k]:e.target.value})}/></label>)}<button className="primary-btn" disabled={busy}><Plus size={16}/> ذخیره کتاب</button><p className="hint">ویرایش و حذف کتاب‌ها در نسخه بعدی پنل تکمیل می‌شود.</p></form>}
    {tab === 'news' && <form className="admin-form" onSubmit={e => {e.preventDefault();onSave('news', { ...newsForm, published: true });setNewsForm({title:'',body:''})}}><h3>انتشار اطلاعیه</h3><label>عنوان<input required value={newsForm.title} onChange={e => setNewsForm({...newsForm,title:e.target.value})}/></label><label>متن اطلاعیه<textarea required rows="5" value={newsForm.body} onChange={e => setNewsForm({...newsForm,body:e.target.value})}/></label><button className="primary-btn" disabled={busy}>انتشار خبر</button></form>}
    {tab === 'media' && <div className="upload-panel"><UploadCloud size={38}/><h3>بارگذاری عکس، فیلم یا فایل صوتی</h3><p>فرمت‌های مجاز را در تنظیمات Storage پروژه محدود کنید. فایل‌ها در فضای ذخیره‌سازی کتابخانه قرار می‌گیرند.</p><label className="primary-btn upload-button">انتخاب فایل<input type="file" accept="image/*,video/*,audio/*" onChange={onUpload}/></label></div>}
  </section>
}