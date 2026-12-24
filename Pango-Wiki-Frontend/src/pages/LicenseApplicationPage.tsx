import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { LicenseApplicationPayload, UserInfo } from '../api/types'
import TopBar from '../components/TopBar'
import { useAuth } from '../contexts/AuthContext'
import './LicenseApplicationPage.css'

const PERSONAL_EMAIL_DOMAINS = ['qq.com', 'foxmail.com', '163.com', '126.com', 'yeah.net', '188.com']

const isPersonalEmail = (email: string) => {
  const domain = email.trim().toLowerCase().split('@').pop() || ''
  return PERSONAL_EMAIL_DOMAINS.some(provider => domain === provider || domain.endsWith(`.${provider}`))
}

const createInitialForm = (user: UserInfo | null): LicenseApplicationPayload => ({
  operatingSystem: 'Windows',
  softwareVersion: '',
  licenseType: 'STANDALONE',
  durationYears: 1,
  macAddress: '',
  address: '',
  officialSubmitted: false,
  emailType: 'ORGANIZATION',
  contactPerson: '',
  contactPhone: '',
  organizationWebsite: '',
  maxUsers: null,
  applicantName: '',
  companyName: '',
  email: '',
  phone: user?.phoneNumber || '',
})

export default function LicenseApplicationPage() {
  const [params] = useSearchParams()
  const source = params.get('source')
  const { user } = useAuth()
  return <LicenseForm key={source === null ? 'new' : `${source}-${user?.id}`} source={source} />
}

function LicenseForm({ source }: { source: string | null }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'edit' | 'retry' | null>(null)
  const { user, loading, logout } = useAuth()
  const [form, setForm] = useState<LicenseApplicationPayload>(() => {
    if (source !== null) return createInitialForm(user)
    try {
      const raw = sessionStorage.getItem('pango_license_draft')
      if (raw) {
        const draft = JSON.parse(raw)
        if (Date.now() - draft.savedAt < 60 * 60 * 1000) return { ...createInitialForm(user), ...draft.form }
      }
    } catch { /* Ignore an expired or invalid local draft. */ }
    return createInitialForm(user)
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (source !== null) return
    sessionStorage.removeItem('pango_license_draft')
    if (user) setForm(previous => ({ ...previous,
      phone: previous.phone || user.phoneNumber || '',
    }))
  }, [user, source])

  useEffect(() => {
    if (source === null || !user) return
    let active = true
    api.getEditableLicense(Number(source)).then(({ code, data, message }) => {
      if (!active) return
      if (code !== 2000 || !data || ![0, 3].includes(data.status)) {
        setError(message || '申请不可修改')
        return
      }
      const initial = createInitialForm(user)
      const values = Object.keys(initial).map(key => [key, data[key as keyof LicenseApplicationPayload] ?? initial[key as keyof LicenseApplicationPayload]])
      setForm({ ...initial, ...Object.fromEntries(values) })
      setMode(data.status === 0 ? 'edit' : 'retry')
    }).catch(() => { if (active) setError('读取申请失败，请返回列表重试') })
    return () => { active = false }
  }, [source, user?.id])

  const goLogin = () => {
    if (source !== null) {
      navigate('/login?returnTo=/my-licenses')
      return
    }
    sessionStorage.setItem('pango_license_draft', JSON.stringify({ form, savedAt: Date.now() }))
    navigate('/login?returnTo=/license-application')
  }

  const update = <K extends keyof LicenseApplicationPayload>(key: K, value: LicenseApplicationPayload[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (!user) { goLogin(); return }
    if (!/^[0-9A-Fa-f]{2}(?:-[0-9A-Fa-f]{2}){5}$/.test(form.macAddress)) {
      setError('请输入正确的 MAC 地址，例如：00-1A-2B-3C-4D-5E')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('请输入正确的邮箱地址')
      return
    }
    if (form.emailType === 'ORGANIZATION' && isPersonalEmail(form.email)) {
      setError('公司或学校邮箱不能使用 QQ 邮箱、Foxmail 或网易个人邮箱，请更换邮箱类型或填写单位邮箱')
      return
    }
    const missing = !form.contactPerson.trim() ? '请填写原厂对接人或渠道商'
      : !form.contactPhone.trim() ? '请填写对接人联系电话'
      : form.emailType === 'ORGANIZATION' && !form.organizationWebsite.trim() ? '请填写公司或学校官网' : ''
    if (missing) {
      setError(missing)
      return
    }
    if (form.licenseType === 'SERVER' && (!Number.isInteger(form.maxUsers) || !form.maxUsers || form.maxUsers < 1 || form.maxUsers > 2147483647)) {
      setError('最大支持人数必须为有效正整数')
      return
    }
    try {
      setSubmitting(true)
      const response = await api.submitLicenseApplication({
        ...form,
        contactPerson: form.contactPerson.trim(),
        contactPhone: form.contactPhone.trim(),
        organizationWebsite: form.emailType === 'ORGANIZATION' ? form.organizationWebsite.trim() : '',
        maxUsers: form.licenseType === 'SERVER' ? form.maxUsers : null,
        macAddress: form.macAddress.toUpperCase(),
      }, mode === 'edit' ? Number(source) : undefined)
      if (response.code === 401) { logout(); goLogin(); return }
      if (response.code !== 2000) throw new Error(response.message || '提交失败')
      if (mode) { navigate('/my-licenses', { replace: true }); return }
      setForm(createInitialForm(user))
      setSuccess('申请已提交，我们将在审核后与您联系')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '提交失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  if (source !== null && !mode) {
    return <main className="license-main"><section className="license-card">
      <p role="status">{error || (!loading && !user ? '请先登录' : '正在读取申请…')}</p>
      <button onClick={() => navigate('/my-licenses')}>返回我的申请</button>
    </section></main>
  }

  return (
    <div className="license-page license-application-page">
      <TopBar
        active="license"
        userLabel={user?.nickName || '访客'}
        onOpenChat={() => navigate('/')}
        onOpenWiki={() => navigate('/docs')}
        onOpenLicense={() => undefined}
        onOpenUser={() => navigate('/my-licenses')}
      />
      <main className="license-main">
        <section className="license-card">
          <div className="license-heading">
            <span>软件授权服务</span>
            <h1>{mode === 'edit' ? '修改 License 申请' : mode === 'retry' ? '重新申请 License' : 'PDS License 申请'}</h1>
            <p>请准确填写软件运行环境和申请人信息，我们将在审核后与您联系。</p>
          </div>
          <div className="license-portal-links"><button type="button" onClick={() => navigate('/my-licenses')}>查看我的 License 申请</button></div>
          {!loading && !user ? <div className="license-message"><p>登录后才能提交申请，已填写的内容会为您保留。</p><button type="button" onClick={goLogin}>登录 / 注册</button></div> : null}
          <form className="license-form" onSubmit={submit}>
            <fieldset>
              <legend>授权信息</legend>
              <div className="license-official">
                <span id="official-submitted-label">是否已在官网提交</span>
                <div className="license-official-options" role="group" aria-labelledby="official-submitted-label">
                  <label className={!form.officialSubmitted ? 'selected' : ''}><input type="radio" name="officialSubmitted" checked={!form.officialSubmitted} onChange={() => update('officialSubmitted', false)} />否，尚未提交</label>
                  <label className={form.officialSubmitted ? 'selected' : ''}><input type="radio" name="officialSubmitted" checked={form.officialSubmitted} onChange={() => update('officialSubmitted', true)} />是，已提交</label>
                </div>
                {form.officialSubmitted ? <p className="license-official-notice" role="status">正在加急处理中，请勿重复提交</p> : null}
              </div>
              <div className="license-grid">
                <label><span>操作系统版本 <span className="license-required">*</span></span><select value={form.operatingSystem} onChange={(event) => update('operatingSystem', event.target.value as 'Windows' | 'Linux')}><option>Windows</option><option>Linux</option></select></label>
                <label><span>软件版本 <span className="license-required">*</span></span><input required maxLength={50} value={form.softwareVersion} onChange={(event) => update('softwareVersion', event.target.value)} placeholder="请输入软件版本号" /></label>
              </div>
              <div className="license-label">授权类型</div>
              <div className="license-options">
                <label className={form.licenseType === 'STANDALONE' ? 'selected' : ''}><input type="radio" name="licenseType" checked={form.licenseType === 'STANDALONE'} onChange={() => setForm(previous => ({ ...previous, licenseType: 'STANDALONE', maxUsers: null }))} /><strong>单机版</strong><span>支持单一用户使用</span></label>
                <label className={form.licenseType === 'SERVER' ? 'selected' : ''}><input type="radio" name="licenseType" checked={form.licenseType === 'SERVER'} onChange={() => update('licenseType', 'SERVER')} /><strong>服务器版</strong><span>支持多用户使用</span></label>
              </div>
              {form.licenseType === 'SERVER' ? <div className="license-grid license-server-users">
                <label className="full-row"><span>最大支持人数 <span className="license-required">*</span></span><input required type="number" min={1} max={2147483647} step={1} value={form.maxUsers ?? ''} onChange={event => update('maxUsers', event.target.value === '' ? null : Number(event.target.value))} placeholder="请输入人数" /><small>请填写本次申请所需的最大使用人数。</small></label>
              </div> : null}
              <div className="license-grid">
                <label><span>使用时长 <span className="license-required">*</span></span><select value={form.durationYears} onChange={(event) => update('durationYears', Number(event.target.value) as 1 | 2 | 3)}><option value={1}>1年</option><option value={2}>2年</option><option value={3}>3年</option></select></label>
                <label><span>MAC 地址 <span className="license-required">*</span></span><input required maxLength={17} value={form.macAddress} onChange={(event) => update('macAddress', event.target.value.toUpperCase())} placeholder="00-1A-2B-3C-4D-5E" /></label>
              </div>
            </fieldset>
            <fieldset>
              <legend>申请人信息</legend>
              <div className="license-grid">
                <label><span>申请人姓名 <span className="license-required">*</span></span><input required maxLength={100} value={form.applicantName} onChange={(event) => update('applicantName', event.target.value)} placeholder="请输入中文姓名或英文姓名" /></label>
                <label><span>联系电话 <span className="license-required">*</span></span><input required maxLength={50} value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="请输入联系电话" /></label>
                <label><span>公司或学校 <span className="license-required">*</span></span><input required maxLength={200} value={form.companyName} onChange={(event) => update('companyName', event.target.value)} placeholder="请输入公司或学校名称" /></label>
                <label><span>联系地址 <span className="license-required">*</span></span><textarea required maxLength={500} value={form.address} onChange={(event) => update('address', event.target.value)} placeholder="请输入详细地址" /></label>
                <div className="full-row license-email-type" role="group" aria-labelledby="email-type-label">
                  <div id="email-type-label" className="license-label">邮箱类型 <span className="license-required">*</span></div>
                  <div className="license-email-options">
                    <label><input type="radio" name="emailType" value="ORGANIZATION" checked={form.emailType === 'ORGANIZATION'} onChange={() => update('emailType', 'ORGANIZATION')} />公司或学校邮箱</label>
                    <label><input type="radio" name="emailType" value="PERSONAL" checked={form.emailType === 'PERSONAL'} onChange={() => update('emailType', 'PERSONAL')} />个人邮箱</label>
                  </div>
                </div>
                <label className="full-row"><span>联系邮箱 <span className="license-required">*</span></span><input required type="email" maxLength={200} value={form.email} onChange={(event) => update('email', event.target.value)} placeholder={form.emailType === 'PERSONAL' ? '请输入接收 License 的邮箱地址' : '请输入公司或学校邮箱地址'} /></label>
                <div className="full-row license-contact-pair">
                  <label><span>原厂对接人或渠道商 <span className="license-required">*</span></span><input required maxLength={100} value={form.contactPerson} onChange={event => update('contactPerson', event.target.value)} placeholder="姓名或渠道商名称" /></label>
                  <label><span>对接人联系电话 <span className="license-required">*</span></span><input required type="tel" maxLength={50} value={form.contactPhone} onChange={event => update('contactPhone', event.target.value)} placeholder="请输入联系电话" /></label>
                </div>
                {form.emailType === 'ORGANIZATION' && (
                  <label className="full-row"><span>公司或学校官网 <span className="license-required">*</span></span><input required maxLength={500} value={form.organizationWebsite} onChange={event => update('organizationWebsite', event.target.value)} placeholder="例如 www.example.com" /></label>
                )}
              </div>
            </fieldset>
            {error ? <div className="license-message error" role="alert">{error}</div> : null}
            {success ? <div className="license-message success">{success}</div> : null}
            <div className="license-actions"><span className="license-field-help">带 <span className="license-required">*</span> 的项目为必填项</span><button type="submit" disabled={submitting || loading} formNoValidate={!user}>{submitting ? '提交中…' : mode === 'edit' ? '保存修改' : mode === 'retry' ? '重新提交' : user ? '提交申请' : '登录后提交申请'}</button></div>
          </form>
        </section>
      </main>
    </div>
  )
}
