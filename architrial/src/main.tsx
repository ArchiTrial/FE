import ReactDOM from 'react-dom/client'
import App from './App'
import { loadState } from '@/lib/api'
import './styles/index.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)
root.render(<p className="page" role="status">Đang tải dữ liệu…</p>)
loadState()
  .then((state) => root.render(<App initial={state} />))
  .catch(() => root.render(<main className="page"><p role="alert">Không tải được dữ liệu.</p><button onClick={() => location.reload()}>Thử lại</button></main>))
