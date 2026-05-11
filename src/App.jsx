import { useEffect, useMemo, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'todo-reminder-items'

const priorityLabels = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
}

const filters = [
  { value: 'all', label: '全部' },
  { value: 'active', label: '未完成' },
  { value: 'today', label: '今日' },
  { value: 'overdue', label: '逾期' },
  { value: 'done', label: '已完成' },
]

function getInitialItems() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

function getTodayInputValue() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

function isSameDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatReminder(value) {
  if (!value) return '未设置提醒'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function getReminderState(item) {
  if (!item.remindAt || item.done) return 'quiet'

  const reminderDate = new Date(item.remindAt)
  const now = new Date()

  if (reminderDate < now) return 'overdue'
  if (isSameDate(reminderDate, now)) return 'today'
  return 'upcoming'
}

function App() {
  const [items, setItems] = useState(getInitialItems)
  const [title, setTitle] = useState('')
  const [remindAt, setRemindAt] = useState(getTodayInputValue)
  const [priority, setPriority] = useState('medium')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const stats = useMemo(() => {
    const activeItems = items.filter((item) => !item.done)
    const overdueItems = activeItems.filter(
      (item) => getReminderState(item) === 'overdue',
    )
    const todayItems = activeItems.filter(
      (item) => getReminderState(item) === 'today',
    )

    return {
      total: items.length,
      active: activeItems.length,
      done: items.length - activeItems.length,
      overdue: overdueItems.length,
      today: todayItems.length,
    }
  }, [items])

  const visibleItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return items
      .filter((item) => {
        const reminderState = getReminderState(item)

        if (filter === 'active' && item.done) return false
        if (filter === 'done' && !item.done) return false
        if (filter === 'today' && reminderState !== 'today') return false
        if (filter === 'overdue' && reminderState !== 'overdue') return false

        return item.title.toLowerCase().includes(normalizedQuery)
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1
        if (!a.remindAt) return 1
        if (!b.remindAt) return -1
        return new Date(a.remindAt) - new Date(b.remindAt)
      })
  }, [filter, items, query])

  function handleSubmit(event) {
    event.preventDefault()
    const trimmedTitle = title.trim()

    if (!trimmedTitle) return

    setItems((currentItems) => [
      {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        remindAt,
        priority,
        done: false,
        createdAt: new Date().toISOString(),
      },
      ...currentItems,
    ])
    setTitle('')
    setPriority('medium')
    setRemindAt(getTodayInputValue())
  }

  function toggleDone(id) {
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    )
  }

  function removeItem(id) {
    setItems((currentItems) => currentItems.filter((item) => item.id !== id))
  }

  function clearCompleted() {
    setItems((currentItems) => currentItems.filter((item) => !item.done))
  }

  return (
    <main className="app-shell">
      <section className="toolbar">
        <div>
          <p className="eyebrow">Todo Reminder</p>
          <h1>待办事项提醒</h1>
        </div>
        <div className="summary" aria-label="待办统计">
          <span>
            <strong>{stats.active}</strong> 未完成
          </span>
          <span>
            <strong>{stats.today}</strong> 今日
          </span>
          <span>
            <strong>{stats.overdue}</strong> 逾期
          </span>
        </div>
      </section>

      <section className="workspace">
        <form className="composer" onSubmit={handleSubmit}>
          <label>
            <span>事项</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：18:30 提交周报"
            />
          </label>

          <div className="composer-grid">
            <label>
              <span>提醒时间</span>
              <input
                type="datetime-local"
                value={remindAt}
                onChange={(event) => setRemindAt(event.target.value)}
              />
            </label>

            <label>
              <span>优先级</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                <option value="high">高优先级</option>
                <option value="medium">中优先级</option>
                <option value="low">低优先级</option>
              </select>
            </label>
          </div>

          <button type="submit">添加待办</button>
        </form>

        <section className="list-panel">
          <div className="list-tools">
            <div className="filters" role="tablist" aria-label="筛选待办">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={filter === item.value ? 'active' : ''}
                  onClick={() => setFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <input
              className="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索待办"
            />
          </div>

          <div className="status-strip">
            <span>共 {stats.total} 项</span>
            <span>{stats.done} 项已完成</span>
            <button type="button" onClick={clearCompleted}>
              清除已完成
            </button>
          </div>

          {visibleItems.length === 0 ? (
            <div className="empty-state">
              <h2>现在没有匹配的待办</h2>
              <p>换个筛选条件，或添加一个新的提醒。</p>
            </div>
          ) : (
            <ul className="todo-list">
              {visibleItems.map((item) => {
                const reminderState = getReminderState(item)

                return (
                  <li
                    className={`todo-item ${item.done ? 'done' : ''}`}
                    key={item.id}
                  >
                    <button
                      type="button"
                      className="check-button"
                      aria-label={item.done ? '标记为未完成' : '标记为完成'}
                      onClick={() => toggleDone(item.id)}
                    >
                      {item.done ? '✓' : ''}
                    </button>

                    <div className="todo-content">
                      <div className="todo-title-row">
                        <h2>{item.title}</h2>
                        <span className={`priority ${item.priority}`}>
                          {priorityLabels[item.priority]}
                        </span>
                      </div>
                      <div className="todo-meta">
                        <span className={`reminder ${reminderState}`}>
                          {formatReminder(item.remindAt)}
                        </span>
                        {reminderState === 'overdue' && <span>已逾期</span>}
                        {reminderState === 'today' && <span>今天提醒</span>}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="delete-button"
                      aria-label="删除待办"
                      onClick={() => removeItem(item.id)}
                    >
                      删除
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </section>
    </main>
  )
}

export default App
