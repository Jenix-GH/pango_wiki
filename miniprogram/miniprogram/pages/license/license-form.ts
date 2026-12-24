const app = getApp()

interface LicenseForm {
  emailType: 'ORGANIZATION' | 'PERSONAL'
  contactPerson: string
  contactPhone: string
  organizationWebsite: string
  maxUsers: string
  officialSubmitted: boolean
  operatingSystem: 'Windows' | 'Linux'
  softwareVersion: string
  licenseType: 'STANDALONE' | 'SERVER'
  durationYears: 1 | 2 | 3
  macAddress: string
  applicantName: string
  companyName: string
  email: string
  phone: string
  address: string
}

interface FieldEvent {
  detail: { value: string | number }
  currentTarget: { dataset: Record<string, unknown> }
}

interface DatasetEvent {
  currentTarget: { dataset: Record<string, unknown> }
}

interface ApiResponse {
  code: number
  message?: string
  data?: { id?: number }
}

interface StoredUserInfo {
  id?: number
  userType?: string
  phoneNumber?: string
}

const emptyForm = (): LicenseForm => ({
  emailType: 'ORGANIZATION',
  contactPerson: '',
  contactPhone: '',
  organizationWebsite: '',
  maxUsers: '',
  officialSubmitted: false,
  operatingSystem: 'Windows',
  softwareVersion: '',
  licenseType: 'STANDALONE',
  durationYears: 1,
  macAddress: '',
  applicantName: '',
  companyName: '',
  email: '',
  phone: '',
  address: '',
})

/** 姓名、公司或学校和联系邮箱保持为空；电话按需带入。提交成功后复位到该状态。 */
const initialForm = (user: StoredUserInfo = {}): LicenseForm => ({
  ...emptyForm(),
  phone: user.phoneNumber || '',
})

const readStoredUser = (): StoredUserInfo => (wx.getStorageSync('userInfo') || {}) as StoredUserInfo

const PERSONAL_EMAIL_DOMAINS = ['qq.com', 'foxmail.com', '163.com', '126.com', 'yeah.net', '188.com']

function isPersonalEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@').pop() || ''
  return PERSONAL_EMAIL_DOMAINS.some(provider => domain === provider || domain.endsWith(`.${provider}`))
}

export function registerLicensePage(editing: boolean) {
  Page({
    data: {
      form: emptyForm(),
      editing,
      ready: !editing,
      editId: 0,
      ownerId: 0,
      operatingSystemOptions: ['Windows', 'Linux'],
      operatingSystemIndex: 0,
      durationOptions: ['1年', '2年', '3年'],
      durationIndex: 0,
      loggedIn: false,
      submitting: false,
      error: '',
      success: '',
    },

    onLoad(options) {
      if (editing) {
        const id = Number(options.id)
        const ownerId = Number(readStoredUser().id)
        this.setData({ ownerId })
        wx.request<{ code: number; message?: string; data: LicenseForm & { status: number } }>({
          url: `${app.globalData.baseHost}/license/application/${id}/editable`,
          header: { Authorization: `Bearer ${wx.getStorageSync('pangoAccessToken')}` },
          success: ({ data }) => {
            const row = data.data
            if (data.code !== 2000 || !row || ![0, 3].includes(row.status) || ownerId !== Number(readStoredUser().id)) {
              this.setData({ error: data.message || '申请不可修改，请返回列表' })
              return
            }
            const form = emptyForm()
            for (const key of Object.keys(form) as Array<keyof LicenseForm>) {
              if (row[key] != null) Object.assign(form, { [key]: row[key] })
            }
            form.maxUsers = String(row.maxUsers ?? '')
            this.setData({ form, ready: true, editId: row.status === 0 ? id : 0,
              operatingSystemIndex: form.operatingSystem === 'Linux' ? 1 : 0,
              durationIndex: form.durationYears - 1 })
          },
          fail: () => this.setData({ error: '读取失败，请返回列表重试' }),
        })
        return
      }
      wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
      this.setData({ form: initialForm(readStoredUser()) })
    },

    onShareAppMessage() {
      return {
        title: '紫光同创 · License 申请',
        path: '/pages/license/license',
        // 使用固定图片，避免默认截图包含申请人的表单信息。
        imageUrl: '/images/pango-logo.png',
      }
    },

    onShareTimeline() {
      return {
        title: '紫光同创 · License 申请',
        query: '',
        imageUrl: '/images/pango-logo.png',
      }
    },

    onShow() {
      const user = readStoredUser()
      if (editing && this.data.ownerId !== Number(user.id)) {
        this.setData({ ready: false, form: emptyForm(), error: '登录状态已变更，请返回列表' })
        return
      }
      const loggedIn = Boolean(user.id && user.userType !== 'GUEST' && wx.getStorageSync('pangoAccessToken'))
      const current = this.data.form
      this.setData({ loggedIn, form: { ...current,
        phone: current.phone || user.phoneNumber || '',
      } })
    },

    login() { wx.navigateTo({ url: '/pages/license-login/license-login' }) },
    openMine() {
      if (editing) wx.navigateBack()
      else wx.navigateTo({ url: '/pages/my-licenses/my-licenses' })
    },
    selectEmailType(event: FieldEvent) {
      this.setData({ 'form.emailType': String(event.detail.value), error: '' })
    },
    selectOfficial(event: FieldEvent) {
      this.setData({ 'form.officialSubmitted': String(event.detail.value) === 'true' })
    },

    openChat() {
      wx.switchTab({ url: '/pages/main/main' })
    },

    openWiki() {
      wx.switchTab({ url: '/pages/wiki/wiki' })
    },

    noop() {},

    inputField(event: FieldEvent) {
      const field = String(event.currentTarget.dataset.field || '')
      if (!field) return
      const value = field === 'macAddress'
        ? String(event.detail.value || '').toUpperCase()
        : String(event.detail.value || '')
      this.setData({ [`form.${field}`]: value, error: '', success: '' })
    },

    selectOperatingSystem(event: FieldEvent) {
      const index = Number(event.detail.value) || 0
      this.setData({
        operatingSystemIndex: index,
        'form.operatingSystem': this.data.operatingSystemOptions[index] as 'Windows' | 'Linux',
      })
    },

    selectDuration(event: FieldEvent) {
      const index = Number(event.detail.value) || 0
      this.setData({ durationIndex: index, 'form.durationYears': (index + 1) as 1 | 2 | 3 })
    },

    selectLicenseType(event: DatasetEvent) {
      const type = String(event.currentTarget.dataset.type || 'STANDALONE') as 'STANDALONE' | 'SERVER'
      this.setData({ 'form.licenseType': type, 'form.maxUsers': type === 'STANDALONE' ? '' : this.data.form.maxUsers })
    },

    submitApplication() {
      if (!this.data.ready || this.data.submitting) return
      if (!this.data.loggedIn) { this.login(); return }
      const form = this.data.form as LicenseForm
      const required: Array<[keyof LicenseForm, string]> = [
        ['softwareVersion', '软件版本'],
        ['macAddress', 'MAC 地址'],
        ['applicantName', '申请人'],
        ['companyName', '公司或学校'],
        ['email', '邮箱'],
        ['phone', '电话'],
        ['address', '地址'],
      ]
      for (const [key, label] of required) {
        if (!String(form[key] || '').trim()) {
          this.setData({ error: `${label}不能为空`, success: '' })
          return
        }
      }
      if (!/^[0-9A-Fa-f]{2}(?:-[0-9A-Fa-f]{2}){5}$/.test(form.macAddress)) {
        this.setData({ error: '请输入正确的 MAC 地址，例如：00-1A-2B-3C-4D-5E', success: '' })
        return
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        this.setData({ error: '请输入正确的邮箱地址', success: '' })
        return
      }
      if (form.emailType === 'ORGANIZATION' && isPersonalEmail(form.email)) {
        this.setData({ error: '公司或学校邮箱不能使用 QQ 邮箱、Foxmail 或网易个人邮箱，请更换邮箱类型或填写单位邮箱', success: '' })
        return
      }
      const missing = !form.contactPerson.trim() ? '请填写原厂对接人或渠道商'
        : !form.contactPhone.trim() ? '请填写对接人联系电话'
        : form.emailType === 'ORGANIZATION' && !form.organizationWebsite.trim() ? '请填写公司或学校官网' : ''
      if (missing) {
        this.setData({ error: missing, success: '' })
        return
      }
      if (form.licenseType === 'SERVER' && (!/^[1-9]\d*$/.test(form.maxUsers) || Number(form.maxUsers) > 2147483647)) {
        this.setData({ error: '最大支持人数必须为有效正整数', success: '' }); return
      }
      const token = String(wx.getStorageSync('pangoAccessToken') || '').trim()
      this.setData({ submitting: true, error: '', success: '' })
      wx.request<ApiResponse>({
        url: `${app.globalData.baseHost}/license/application/submit${this.data.editId ? '?editId=' + this.data.editId : ''}`,
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        data: {
          ...form,
          contactPerson: form.contactPerson.trim(),
          contactPhone: form.contactPhone.trim(),
          organizationWebsite: form.emailType === 'ORGANIZATION' ? form.organizationWebsite.trim() : '',
          maxUsers: form.licenseType === 'SERVER' ? Number(form.maxUsers) : null,
          macAddress: form.macAddress.toUpperCase(),
        },
        success: result => {
          const response = result.data
          if (result.statusCode === 401 || response.code === 401) {
            this.setData({ loggedIn: false, error: '登录已失效，请重新登录；已填写内容保留。' })
            this.login()
            return
          }
          if (result.statusCode < 200 || result.statusCode >= 300 || response.code !== 2000) {
            this.setData({ error: response.message || '提交失败，请稍后重试' })
            return
          }
          if (editing) { wx.navigateBack(); return }
          this.setData({
            form: initialForm(readStoredUser()),
            operatingSystemIndex: 0,
            durationIndex: 0,
            success: '申请已提交，我们将在审核后与您联系',
          })
        },
        fail: error => {
          console.error('License 申请提交失败', error)
          this.setData({ error: '提交失败，请检查网络后重试' })
        },
        complete: () => this.setData({ submitting: false }),
      })
    },
  })
}
