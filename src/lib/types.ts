export type Role = '看護師' | '理学療法士'
export type StaffId = string
export type ClientId = string

export interface Staff {
  id: StaffId
  name: string // 表示名（架空）
  role: Role
  employment: '常勤' | '非常勤'
}

export interface Client {
  id: ClientId
  name: string // 「A様」などの識別子のみ
  /** 振替のしやすさ。low = 状態が安定していて別日に回しやすい */
  priority: 'high' | 'normal' | 'low'
}

export interface ShiftCode {
  key: string // 内部キー
  label: string // 表示（日勤など）
  symbols: string[] // Excelで使う記号（日、日勤 など）
  start: number | null
  end: number | null
  work: boolean
}

export type VisitKind = '訪問看護' | '訪問リハ'

export interface Visit {
  id: string
  date: string
  clientId: ClientId
  staffId: StaffId | null // null = 未割当
  start: number
  end: number
  kind: VisitKind
  status: 'active' | 'cancelled'
}

export type DisturbanceType =
  | 'staff_absent'
  | 'staff_partial'
  | 'client_cancel'
  | 'client_time'
  | 'client_date'

export type Reason = '体調不良' | '家庭の事情' | '利用者都合' | '入院' | 'その他'

export interface Disturbance {
  type: DisturbanceType
  date: string
  staffId?: StaffId
  clientId?: ClientId
  /** staff_absent: 終日/午前/午後 */
  range?: '終日' | '午前' | '午後'
  /** staff_partial: この時刻以降は不在 */
  leaveAt?: number
  /** staff_partial: この時刻までは不在（遅れて出勤） */
  arriveAt?: number
  /** client_time: 新しい開始時刻 */
  newStart?: number
  /** client_date: 新しい日付 */
  newDate?: string
  /** 対象の訪問（同じ日に複数ある場合） */
  visitId?: string
  reason: Reason
  input: 'voice' | 'manual'
}

export interface Placement {
  staffId: StaffId | null
  date: string
  start: number
  end: number
}

export type ChangeType = 'reassign' | 'time' | 'date' | 'cancel' | 'unassigned'

export interface Change {
  visitId: string
  clientId: ClientId
  kind: VisitKind
  type: ChangeType[]
  before: Placement
  after: Placement | null // null = なし（キャンセル）
}

export interface Plan {
  key: 'A' | 'B' | 'C'
  title: string
  concept: string
  changes: Change[]
  warnings: string[]
  note?: string
  signature: string
}

export interface Version {
  id: string
  date: string
  no: number // 第◯版
  createdAt: string
  disturbance: Disturbance
  planKey: 'A' | 'B' | 'C'
  planTitle: string
  changes: Change[]
}

export interface Draft {
  disturbance: Disturbance
  plan: Plan
}
