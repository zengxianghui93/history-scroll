export interface WeeklyDay { date: string; seconds: number }
export interface WeeklySummary { week: string; seconds: number; days: WeeklyDay[] }
export interface WeeklyLetter extends WeeklySummary { notes: number }
export interface WeeklyView { week: string; year: string; dateLabel: string; duration: string; daysCount: number; notes: number; calendar: Array<{date: string; label: string; read: boolean}> }
