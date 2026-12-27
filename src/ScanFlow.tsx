import { tr } from './language.ts'
import { useRef } from 'react'
import { GitFork, X } from 'lucide-react'
import flowVi from './scan-recovery.svg?url'
import flowEn from './scan-recovery.en.svg?url'
const flow = tr(flowVi, flowEn)

export function ScanFlow() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="try-lab" data-action="scan-flow" onClick={() => dialog.current?.showModal()}>
      <GitFork size={16}/>{tr('Xem lưu đồ quét và phục hồi', 'View scan and recovery flowchart')}
    </button>
    <dialog ref={dialog} className="scan-flow" aria-label={tr('Lưu đồ quét và phục hồi', 'Scan and recovery flowchart')}
      onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
      <header><strong>{tr('Quét sâu và phục hồi dữ liệu', 'Deep scan and data recovery')}</strong>
        <button className="icon" aria-label={tr('Đóng lưu đồ', 'Close flowchart')} onClick={() => dialog.current?.close()}><X size={18}/></button>
      </header>
      <div><img src={flow} alt={tr('Quét theo lịch hoặc thủ công, đối chiếu danh mục, xử lý thiếu bản, kiểm tra nội dung và quyết định mở đọc hoặc cách ly.', 'Scheduled and manual scans compare stored IDs to the catalog, restore missing copies and verify content before enabling reads or keeping a node isolated.')}/></div>
    </dialog>
  </>
}
