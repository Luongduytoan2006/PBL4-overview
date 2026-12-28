import { tr } from '../language.ts'
import type { Scenario, Step } from '../schema.ts'
import type { Guide } from './guide.ts'
import { recoveryCases } from './recovery.ts'
import { triggers } from './scan.ts'

type Stages = Guide['stages']

function backupGuide(index: number): Guide {
  const lookup: Stages = [
    [tr('Tìm bản lưu', 'Find backup'), tr('Coordinator tìm ID 900002 của cụm 10 trong các mốc sao lưu, ưu tiên mốc gần nhất.', 'The Coordinator searches backups for ID 900002 in cluster 10, starting with the latest one.')],
    [tr('Thiếu ID', 'ID missing'), tr('Kho lưu không có bản phù hợp. Muốn sinh lại vector, hệ thống phải có văn bản và cấu hình mô hình gốc.', 'No usable backup contains this ID. Regeneration requires the original text and model settings.')],
  ]
  const refill: Stages = [
    [tr('Ghi hai bản', 'Write copies'), tr('Coordinator gửi vector đã xác minh cho Node 2 và Node 3. Mỗi node ghi ID 900002 vào cụm 10.', 'The Coordinator sends the verified vector to Nodes 2 and 3. Both write ID 900002 to cluster 10.')],
    [tr('Đọc lại', 'Read back'), tr('Coordinator yêu cầu từng node trả lại vector vừa ghi để kiểm tra độc lập.', 'The Coordinator asks each node to return the newly written vector for an independent check.')],
    [tr('Xác minh', 'Verify'), tr('Cả hai node trả đúng ID, đúng cụm và nội dung khớp mã SHA-256 gốc. ID 900002 đã có đủ hai bản.', 'Both nodes return the correct ID, cluster and original SHA-256 hash. ID 900002 now has two verified copies.')],
  ]
  const cases: Guide[] = [
    {
      problem: tr('Làm sao lưu đủ dữ liệu để dựng lại cả ba node khi mỗi vector có tới hai bản?', 'Each vector has two copies. What must a backup include to rebuild all three nodes?'),
      stages: [
        [tr('Xuất DB luật', 'Export law DB'), tr('Tác vụ tạm khóa ghi, xuất văn bản luật, danh mục ID và tâm cụm để giữ cùng một phiên dữ liệu.', 'The job pauses writes and exports the legal text, ID catalog and centroids from the same dataset version.')],
        [tr('So hai bản', 'Check copies'), tr('Ba node cung cấp dữ liệu. Tác vụ đối chiếu từng cặp, giữ một vector cùng vị trí của cả hai bản khi chúng khớp nhau.', 'The job compares pairs from all three nodes. For each matching pair it keeps one vector and the locations of both copies.')],
        [tr('Lưu bộ mới', 'Save backup'), tr('Tác vụ chuyển bộ đầy đủ sang máy 2. Máy lưu kiểm tra các tệp trước khi công bố mốc phục hồi.', 'The job transfers the full set to machine 2, which checks the files before publishing the recovery point.')],
      ],
      recap: tr('Khóa ghi → xuất DB luật và tâm cụm → so hai bản → lưu một vector kèm hai vị trí. Từ đó có thể dựng lại cả ba node.', 'Pause writes → export laws and centroids → compare copies → save each vector and both locations to rebuild all three nodes.'),
    },
    {
      problem: tr('Kho đã có năm mốc. Nếu xóa mốc cũ trước mà bộ thứ sáu bị lỗi, nhóm sẽ mất một phương án phục hồi.', 'There are five backups. Deleting the oldest before checking the sixth risks losing a recovery option.'),
      stages: [
        [tr('Ghi tạm', 'Stage files'), tr('Tác vụ gửi bộ thứ sáu vào vùng tạm trên máy 2. Cả năm mốc cũ vẫn dùng được.', 'The job sends backup 6 to temporary storage on machine 2. All five earlier backups remain usable.')],
        [tr('Kiểm tra tệp', 'Verify files'), tr('Máy 2 tính SHA-256 của từng tệp, đối chiếu với danh mục và báo kết quả cho tác vụ. Nếu có lỗi, dừng tại đây.', 'Machine 2 checks each file against its SHA-256 hash in the manifest and reports the result. A mismatch stops publication.')],
        [tr('Thay mốc cũ', 'Rotate copies'), tr('Bộ thứ sáu đạt kiểm tra. Tác vụ công bố mốc 6 rồi mới bỏ mốc 1. Kho giữ các mốc 2 đến 6.', 'After verification the job publishes backup 6, then removes backup 1. The vault now holds backups 2 through 6.')],
      ],
      recap: tr('Ghi tạm → kiểm tra từng tệp → công bố → bỏ mốc cũ nhất. Kho luôn giữ năm mốc hợp lệ.', 'Stage → verify files → publish → retire the oldest backup. Five verified backups remain available.'),
    },
    {
      problem: tr('Sau khi thay hai kho đã được xác nhận, cả Node 2 và Node 3 đều thiếu ID 900002. Có thể bù riêng ID này không?', 'After an approved replacement, both Nodes 2 and 3 lack ID 900002. Can we restore just this vector?'),
      stages: [
        [tr('Lấy bản lưu', 'Load backup'), tr('Kho trả về vector 900002. Coordinator kiểm tra ID, cụm 10 và SHA-256 theo danh mục hiện tại trước khi ghi.', 'The vault returns vector 900002. The Coordinator checks the ID, cluster 10 and SHA-256 hash against the current catalog before writing.')],
        ...refill,
      ],
      recap: tr('Tìm đúng ID → kiểm tra cụm và SHA-256 → bù hai bản → đọc lại. Các ID khác vẫn giữ nguyên.', 'Find ID → verify cluster and hash → restore both copies → read back. Other IDs stay intact.'),
    },
    {
      problem: tr('Cả hai bản của ID 900002 đều mất. Nếu kho sao lưu cũng thiếu ID này, lấy gì để dựng lại vector?', 'Both copies of ID 900002 are gone. How can we reconstruct the vector if the backups lack it too?'),
      stages: [
        ...lookup,
        [tr('Tìm lô gốc', 'Find batch'), tr('Coordinator dùng ID 900002 để tìm lô văn bản từng được đưa vào BGE-M3.', 'The Coordinator uses ID 900002 to identify the text batch originally sent to BGE-M3.')],
        [tr('Lấy 8 đoạn', 'Get passages'), tr('DB luật trả đúng tám đoạn theo thứ tự ban đầu để tái tạo đầu vào của mô hình.', 'The law database returns eight passages in their original order to reproduce the model input.')],
        [tr('Chạy BGE-M3', 'Run BGE-M3'), tr('Coordinator kiểm tra cấu hình mô hình rồi gửi cả lô cho Embedding Service tính lại vector.', 'The Coordinator checks the model settings and sends the full batch to the Embedding Service for regeneration.')],
        [tr('So mã gốc', 'Compare hash'), tr('Coordinator chỉ lấy vector ứng với 900002. SHA-256 khớp danh mục nên có thể ghi bù.', 'The Coordinator extracts the vector for 900002. Its SHA-256 matches the catalog, so the write can proceed.')],
        ...refill,
      ],
      recap: tr('Thiếu bản lưu → dựng lại lô gốc → chạy BGE-M3 → so SHA-256 → ghi và đọc lại hai bản. Chỉ bù ID bị mất.', 'Backup miss → recreate the batch → run BGE-M3 → verify hash → write and check both copies. Only the missing ID is restored.'),
    },
    {
      problem: tr('ID 900002 được thêm sau lần sao lưu gần nhất. Khi mất cả hai bản, làm sao biết vector sinh lại có đúng không?', 'ID 900002 was added after the last backup. If both copies disappear, how can we verify a regenerated vector?'),
      stages: [
        ...lookup,
        [tr('Sinh lại', 'Regenerate'), tr('Coordinator gửi văn bản gốc cho Embedding Service chạy lại BGE-M3 với cấu hình đã xác minh.', 'The Coordinator sends the original text to the Embedding Service to run BGE-M3 with the verified settings.')],
        [tr('Dừng ghi', 'Stop writes'), tr('Vector trả về có SHA-256 khác mã gốc. Coordinator giữ cách ly và không ghi vào node nào.', 'The returned vector has a different SHA-256 hash. The Coordinator keeps the nodes isolated and writes neither copy.')],
      ],
      recap: tr('Tìm bản lưu → sinh lại → so mã gốc. SHA-256 lệch nên dừng trước khi ghi, tránh đưa dữ liệu sai vào cả hai node.', 'Check backups → regenerate → compare hashes. A mismatch blocks the write to both nodes.'),
    },
    {
      problem: tr('Dữ liệu mất trên diện rộng. Làm sao đưa DB luật, tâm cụm và ba node về cùng một thời điểm?', 'Data loss is widespread. How can we bring the law database, centroids and all three nodes back to the same point in time?'),
      stages: [
        [tr('Dựng thử', 'Stage restore'), tr('Hệ thống vào bảo trì. Quản trị viên xác nhận bộ 5. Tác vụ lấy bộ này từ kho để dựng và kiểm tra trong vùng tạm.', 'The system enters maintenance. An administrator confirms backup 5. The job restores it to a temporary area for testing.')],
        [tr('Thay dữ liệu', 'Restore data'), tr('Sau khi kiểm tra, tác vụ thay đồng bộ DB luật, tâm cụm và ba kho node. Hệ thống chờ xác minh dịch vụ trước khi mở lại.', 'The job replaces the law database, centroids and all three stores together. Service checks must pass before reopening.')],
      ],
      recap: tr('Bảo trì → chọn mốc → dựng thử → thay đồng bộ → kiểm tra trước khi mở lại. Toàn bộ kho luật trở về cùng một phiên.', 'Maintenance → select backup → stage → replace together → verify before reopening. All stores share one version.'),
    },
  ]
  return cases[index]
}

function scanGuide(index: number, step: Step): Guide {
  const preview = step.metrics[0].value === triggers.preview
  const scheduled = step.metrics[0].value === triggers.schedule
  const problems = [
    tr('Cả ba node đều trả lời heartbeat. Làm sao biết mỗi ID thực sự có đủ hai bản đúng?', 'All three nodes respond to heartbeats. How can we confirm each ID has two valid copies?'),
    tr('Cụm 10 cần hai bản của ID 900002 nhưng Node 2 thiếu một bản. Có thể lấy lại từ đâu?', 'Cluster 10 needs two copies of ID 900002. Node 2 is missing its copy. Where can we get another?'),
    tr('Node 2 và Node 3 vẫn kết nối nhưng cả hai kho đều trống. Đây có phải lượt thay kho đã được duyệt?', 'Nodes 2 and 3 are connected but both stores are empty. Was this replacement authorized?'),
    tr('Hai node đều có ID 900002 nhưng nội dung khác nhau. Bản nào đáng tin cậy?', 'Two nodes hold ID 900002 with different content. Which copy can we trust?'),
    tr('Node 1 có thêm bản thứ ba của ID 900002. Khi nào có thể xóa mà vẫn giữ đủ hai bản đúng?', 'Node 1 holds a third copy of ID 900002. When is it safe to delete it while keeping both valid copies?'),
  ]
  const findings = [
    tr('Mỗi ID nằm đúng hai nơi. Cụm và SHA-256 đều khớp danh mục nên lượt quét kết thúc mà không ghi dữ liệu.', 'Each ID is in the right two locations. Cluster IDs and SHA-256 hashes match the catalog, so the scan finishes without writes.'),
    tr('Node 2 thiếu 900002, Node 3 còn bản sao.', 'Node 2 lacks 900002. Node 3 still has a copy.') + (preview ? tr(' Lượt xem trước chỉ báo thiếu.', ' Preview only reports the missing ID.') : tr(' Coordinator cách ly Node 2 để chép bù.', ' The Coordinator isolates Node 2 for repair.')),
    tr('Cả hai kho đều trống. ', 'Both stores are empty. ') + (preview ? tr('Quản trị viên có hai phút để xác nhận thay kho. Chưa ghi dữ liệu.', 'An administrator has two minutes to confirm replacement. No data has been written.') : tr('Chưa có xác nhận thay kho nên hệ thống vào bảo trì để kiểm tra.', 'Replacement was not confirmed, so the system enters maintenance for investigation.')),
    tr('Chỉ bản trên Node 3 khớp SHA-256 gốc.', 'Only the copy on Node 3 matches the original SHA-256 hash.') + (preview ? tr(' Lượt xem trước báo sai và giữ nguyên dữ liệu.', ' Preview reports the mismatch and leaves the data intact.') : tr(' Coordinator cách ly Node 2 để sửa.', ' The Coordinator isolates Node 2 for repair.')),
    tr('Node 2 và Node 3 giữ đúng hai bản. ', 'Nodes 2 and 3 hold the correct copies. ') + (scheduled ? tr('Hai lần quét theo lịch cách nhau 24 giờ cùng thấy bản dư trên Node 1.', 'Two scheduled scans 24 hours apart found the same extra copy on Node 1.') : tr('Quét thủ công chỉ báo bản dư trên Node 1.', 'A manual scan only reports the extra copy on Node 1.')),
  ]
  const stages: Stages = [
    [tr('Lấy danh mục', 'Get catalog'), tr('DB luật cung cấp danh sách ID, cụm và mã kiểm tra gốc để xác định mỗi node cần giữ dữ liệu nào.', 'The law database supplies IDs, clusters and reference hashes to establish what each node should hold.')],
    [tr('Hỏi ba node', 'Query nodes'), tr('Coordinator yêu cầu ba node cung cấp danh sách ID để đối chiếu vị trí và kiểm tra các bản cần so sánh.', 'The Coordinator asks all three nodes for ID lists to compare locations and identify copies that need checking.')],
    [tr('Đối chiếu', 'Compare'), findings[index]],
  ]
  if (!preview && (index === 1 || index === 3)) stages.push(
    [tr('Hỏi bản sao', 'Fetch copy'), tr('Coordinator yêu cầu Node 3 trả vector 900002 của cụm 10.', 'The Coordinator asks Node 3 for vector 900002 in cluster 10.')],
    [tr('Kiểm nguồn', 'Check source'), tr('Node 3 trả vector. Coordinator xác minh ID, cụm và nội dung trước khi dùng làm nguồn.', 'Node 3 returns the vector. The Coordinator verifies the ID, cluster and content before using it as the source.')],
    index === 1 ? [tr('Ghi bù', 'Backfill'), tr('Node 2 ghi vector còn thiếu vào cụm 10. Các ID khác giữ nguyên.', 'Node 2 writes the missing vector to cluster 10. Other IDs stay intact.')]
      : [tr('Thay bản sai', 'Replace copy'), tr('Sau khi kiểm tra lại danh tính hai kho, Coordinator gỡ bản sai trên Node 2 và ghi bản đúng từ Node 3.', 'After rechecking both store identities, the Coordinator removes the corrupt copy on Node 2 and writes the valid one from Node 3.')],
    [tr('Đọc lại', 'Read back'), tr('Coordinator yêu cầu Node 2 đọc lại ID 900002 vừa ghi.', 'The Coordinator asks Node 2 to read back ID 900002.')],
    [tr('Xác minh', 'Verify'), tr('Node 2 trả đúng ID, cụm và nội dung. Coordinator xác nhận hai bản khớp nhau trước khi mở lại tuyến đọc.', 'Node 2 returns the correct ID, cluster and content. The Coordinator verifies both copies match before restoring the read route.')],
  )
  if (scheduled && index === 4) stages.push(
    [tr('Xóa bản dư', 'Remove extra'), tr('Sau khi kiểm tra lại danh tính kho và hai bản đúng, Coordinator yêu cầu Node 1 xóa riêng ID 900002.', 'After confirming the store identity and both valid copies, the Coordinator asks Node 1 to remove only ID 900002.')],
    [tr('Kiểm tra lại', 'Recheck'), tr('Coordinator hỏi lại Node 1 để kiểm tra ID vừa xóa.', 'The Coordinator queries Node 1 again to confirm removal.')],
    [tr('Xác nhận', 'Confirm'), tr('Node 1 không còn ID 900002. Hai bản hợp lệ vẫn ở Node 2 và Node 3.', 'Node 1 no longer has ID 900002. The two valid copies remain on Nodes 2 and 3.')],
  )
  const summaries = [
    tr('Lấy danh mục → kiểm tra ba node → xác nhận đủ hai bản đúng. Lượt quét kết thúc mà không cần sửa.', 'Get catalog → check three nodes → confirm two valid copies. No repairs are needed.'),
    preview ? tr('Đối chiếu → báo thiếu 900002 ở Node 2. Xem trước chỉ xác định phần cần bù.', 'Compare → report missing 900002 on Node 2. Preview only identifies gaps.')
      : tr('Tìm ID thiếu → lấy bản từ Node 3 → bù Node 2 → đọc lại. Đủ hai bản đúng mới mở tuyến.', 'Find missing ID → fetch from Node 3 → backfill Node 2 → verify both copies before reopening.'),
    preview ? tr('Phát hiện hai kho trống → chờ xác nhận thay kho trong hai phút. Chưa có thao tác ghi.', 'Detect two empty stores → allow two minutes to confirm replacement. No writes yet.')
      : tr('Phát hiện hai kho trống ngoài dự kiến → vào bảo trì → chờ quản trị viên kiểm tra trước khi phục hồi.', 'Detect two unexpectedly empty stores → enter maintenance → wait for administrator review before recovery.'),
    preview ? tr('So mã gốc → phát hiện Node 2 sai nội dung. Xem trước chỉ báo lỗi, giữ nguyên dữ liệu.', 'Compare hashes → identify corruption on Node 2. Preview reports the issue without modifying data.')
      : tr('So SHA-256 → kiểm tra nguồn ở Node 3 → thay bản sai ở Node 2 → đọc lại. Chỉ sửa bản đã xác định sai.', 'Compare hashes → verify Node 3 → replace the bad copy on Node 2 → read back. Only the corrupt copy changes.'),
    scheduled ? tr('Hai lượt quét cùng thấy bản dư → kiểm tra hai bản đúng → xóa bản thứ ba → xác nhận lại.', 'Two scans confirm the extra copy → verify both valid copies → remove the third → recheck.')
      : tr('Đối chiếu vị trí → báo bản dư. Quét thủ công giữ lại bản này để chờ kiểm tra theo lịch.', 'Compare locations → report extra copy. Manual scans keep it for scheduled verification.'),
  ]
  return { problem: problems[index], stages, recap: summaries[index] }
}

function recoveryGuide(id: string): Guide {
  const catalog: Stages = [
    [tr('Hỏi DB luật', 'Query law DB'), tr('Coordinator yêu cầu danh mục các đoạn luật đã có vector thuộc những cụm mà Node 2 phải giữ.', 'The Coordinator requests the indexed passages assigned to clusters that Node 2 should store.')],
    [tr('Lấy danh mục', 'Get catalog'), tr('DB luật trả ID và cụm dự kiến. Nếu kho đã ghim, danh mục còn có SHA-256 để kiểm tra nội dung.', 'The law database returns the expected IDs and clusters. A pinned corpus also provides reference SHA-256 hashes.')],
  ]
  const inventory: Stages = [
    ...catalog,
    [tr('Liệt kê ID', 'List IDs'), tr('Coordinator yêu cầu Node 2 liệt kê các ID đang có trong kho.', 'The Coordinator asks Node 2 to list the IDs in its store.')],
    [tr('So danh sách', 'Compare lists'), tr('Node 2 chỉ trả ID 900001. So với danh mục hai ID, Coordinator phát hiện thiếu 900002.', 'Node 2 returns only ID 900001. Comparing this with the two expected IDs reveals that 900002 is missing.')],
    [tr('Đọc 900001', 'Read 900001'), tr('Coordinator yêu cầu đọc lại vector đã có để kiểm tra xem ID 900001 có nằm đúng cụm không.', 'The Coordinator requests the stored vector to verify that ID 900001 is in the correct cluster.')],
    [tr('Chốt ID thiếu', 'Identify gap'), tr('Vector 900001 đúng cụm. Danh sách cần bù chỉ có 900002. Chưa ghi dữ liệu trong lượt đối chiếu này.', 'Vector 900001 is in the right cluster. Only 900002 needs repair. This comparison makes no writes.')],
  ]
  const source: Stages = [[tr('Hỏi Node 3', 'Ask Node 3'), tr('Coordinator yêu cầu Node 3 đọc vector 900002 của cụm 10 để bù cho Node 2.', 'The Coordinator asks Node 3 for vector 900002 in cluster 10 to repair Node 2.')]]
  const copied: Stages = [
    ...source,
    [tr('Kiểm nguồn', 'Check source'), tr('Node 3 trả vector 900002. Coordinator kiểm tra ID, cụm và mã gốc nếu kho đã ghim.', 'Node 3 returns vector 900002. The Coordinator checks the ID, cluster and reference hash if pinning is enabled.')],
    [tr('Ghi bù', 'Backfill'), tr('Coordinator gửi vector đã kiểm tra cho Node 2 để ghi vào cụm 10. Node 2 vẫn bị cách ly.', 'The Coordinator sends the verified vector to Node 2 for storage in cluster 10. Node 2 remains isolated.')],
    [tr('Nhận xác nhận', 'Receive ACK'), tr('Node 2 báo đã ghi. Phản hồi này chưa chứng minh nội dung lưu trên đích khớp bản nguồn.', 'Node 2 acknowledges the write. This alone cannot prove the stored data matches the source.')],
    [tr('Đọc lại', 'Read back'), tr('Coordinator yêu cầu Node 2 trả lại vector 900002 vừa ghi để so với bản lấy từ Node 3.', 'The Coordinator asks Node 2 to return vector 900002 for comparison with the copy from Node 3.')],
  ]
  const save: Stages = [[tr('Lưu UUID', 'Save UUID'), tr('Khi dữ liệu đã đủ và UUID vẫn khớp lúc bắt đầu, Coordinator ghi mã kho Node 2 vào tệp trạng thái.', 'Once all data is present and the UUID still matches, the Coordinator records the Node 2 store UUID in its state file.')]]
  const cases = {
    quarantine: [tr('Node 2 khởi động lại với thư mục dữ liệu mới. Trong lúc kiểm tra kho, ai phục vụ cụm 10?', 'Node 2 restarted with a new data directory. Which node serves cluster 10 during verification?'), [
      [tr('Nhận nhịp', 'Heartbeat'), tr('Node 2 báo đã nạp xong dữ liệu nhưng UUID khác lần trước. Coordinator tạm loại Node 2 khỏi tuyến đọc.', 'Node 2 has loaded the data but reports a new UUID. The Coordinator temporarily removes it from read routing.')],
      [tr('Đổi tuyến', 'Reroute'), tr('Coordinator chuyển lệnh tìm kiếm cụm 10 sang Node 3 đang giữ bản sao.', 'The Coordinator sends the cluster 10 search to Node 3, which holds the replica.')],
      [tr('Nhận kết quả', 'Get results'), tr('Node 3 trả ID và điểm tương đồng. Truy vấn vẫn có kết quả trong lúc Node 2 chờ xác minh.', 'Node 3 returns IDs and similarity scores. Search continues while Node 2 awaits verification.')],
    ]],
    legacy: [tr('Khi chưa bật ghim kho, Coordinator dựa vào đâu để phát hiện vector bị thiếu?', 'Without corpus pinning, how does the Coordinator detect missing vectors?'), [
      ...catalog,
      [tr('Hỏi Node 2', 'Ask Node 2'), tr('Coordinator yêu cầu Node 2 liệt kê ID hiện có bằng ListIds.', 'The Coordinator calls ListIds on Node 2 to list stored IDs.')],
      [tr('So ID', 'Compare IDs'), tr('Coordinator đối chiếu danh sách trả về với các ID dự kiến để xác định phần thiếu cần kiểm tra tiếp.', 'The Coordinator compares the returned list with expected IDs to identify gaps for investigation.')],
    ]],
    pinned: [tr('Node 2 có đủ ID nhưng nội dung có thể đã đổi. Ghim kho giúp phát hiện sai lệch thế nào?', 'Node 2 has every ID, but the contents may have changed. How does pinning reveal a mismatch?'), [
      ...catalog,
      [tr('Đọc vector', 'Read vectors'), tr('Coordinator yêu cầu Node 2 trả nội dung vector theo ID trong danh mục đã ghim.', 'The Coordinator requests the vectors on Node 2 using IDs from the pinned catalog.')],
      [tr('So SHA-256', 'Check SHA-256'), tr('Coordinator tính SHA-256 của vector và đối chiếu với mã gốc. Bản sai không được dùng làm nguồn.', 'The Coordinator computes SHA-256 and compares it with the original hash. A mismatched copy cannot serve as a source.')],
    ]],
    marker: [tr('Nếu DB luật thuộc thế hệ dữ liệu khác với kho đã ghim, có nên tiếp tục chép bù?', 'Should repair proceed when the law database and pinned corpus belong to different generations?'), [
      [tr('Hỏi thế hệ', 'Get version'), tr('Coordinator yêu cầu DB luật cung cấp thông tin nhận diện bộ dữ liệu hiện tại.', 'The Coordinator asks the law database to identify its current dataset.')],
      [tr('Dừng sửa', 'Stop repair'), tr('Thông tin trả về không khớp cấu hình ghim. Coordinator chưa đọc ID hay ghi gì vào Node 2.', 'The returned version differs from the pin. The Coordinator stops before reading IDs or writing to Node 2.')],
    ]],
    inventory: [tr('Node 2 cần giữ hai vector. Làm sao biết phải chép bù ID nào?', 'Node 2 should hold two vectors. How do we identify the missing one?'), inventory],
    dry: [tr('Muốn biết Node 2 thiếu những gì mà chưa sửa kho, cần kiểm tra ra sao?', 'How can we find missing data on Node 2 without modifying its store?'), inventory],
    existing: [tr('Danh sách ID đã đủ. Liệu vector 900002 trên Node 2 có còn đúng nội dung?', 'All IDs are present. Is the content of vector 900002 on Node 2 still correct?'), [
      ...catalog,
      [tr('Liệt kê ID', 'List IDs'), tr('Coordinator yêu cầu danh sách ID từ Node 2.', 'The Coordinator requests the ID list from Node 2.')],
      [tr('Đếm ID', 'Count IDs'), tr('Node 2 trả đủ hai ID. Coordinator còn phải kiểm tra nội dung theo danh mục đã ghim.', 'Node 2 returns both IDs. The Coordinator must still check the content against the pinned catalog.')],
      [tr('Đọc vector', 'Read vectors'), tr('Coordinator yêu cầu Node 2 trả nội dung để tính SHA-256.', 'The Coordinator requests the vector content from Node 2 to compute SHA-256.')],
      [tr('Phát hiện sai', 'Find mismatch'), tr('SHA-256 của ID 900002 không khớp mã gốc. Coordinator giữ cách ly để xử lý bản sai.', 'The hash of ID 900002 differs from the reference. Node 2 remains isolated for repair.')],
    ]],
    locked: [tr('Một lượt nạp đang thay đổi dữ liệu. Có thể đối chiếu an toàn ngay lúc này không?', 'An ingestion job is modifying the data. Can a comparison run safely now?'), [
      [tr('Xin khóa', 'Request lock'), tr('Coordinator xin khóa trong PostgreSQL để danh mục không thay đổi giữa lượt sửa.', 'The Coordinator requests a PostgreSQL lock to prevent catalog changes during repair.')],
      [tr('Hết thời gian', 'Timeout'), tr('Sau ba giây vẫn chưa lấy được khóa. Coordinator dừng trước khi đọc hoặc ghi kho Node 2.', 'The lock is still unavailable after three seconds. The Coordinator stops before reading or writing the Node 2 store.')],
    ]],
    copied: [tr('Node 2 thiếu vector 900002 của cụm 10. Node 3 còn bản sao. Làm sao chép bù và kiểm tra bản mới?', 'Node 2 lacks vector 900002 in cluster 10. Node 3 has a copy. How do we restore and verify it?'), [
      ...copied,
      [tr('So hai bản', 'Check copies'), tr('Node 2 trả đúng ID, cụm và từng giá trị vector. Coordinator xác nhận đã chép đủ một bản, chờ kiểm tra kho trước khi mở lại.', 'Node 2 returns the right ID, cluster and vector values. One copy is verified. The store still needs checks before reopening.')],
    ]],
    missing: [tr('Node 2 thiếu 900002. Nếu Node 3 cũng mất bản sao thì còn nguồn nào?', 'Node 2 lacks 900002. Which source is left if Node 3 also lost its copy?'), [
      ...source, [tr('Thiếu cả hai', 'Both missing'), tr('Node 3 không có ID này. Lượt chép dừng trước khi ghi, cần tìm bản lưu hoặc sinh lại từ văn bản gốc.', 'Node 3 lacks this ID. Copying stops before any write. Recovery requires a backup or regeneration from the original text.')],
    ]],
    source: [tr('Node 3 có ID 900002 nhưng bản sao có thể bị hỏng. Có nên chép ngay?', 'Node 3 holds ID 900002 but its copy may be corrupt. Should we copy it immediately?'), [
      ...source, [tr('Loại bản sai', 'Reject copy'), tr('SHA-256 của vector trên Node 3 lệch mã gốc trong DB luật. Coordinator dừng ghi để tránh nhân bản lỗi.', 'The vector on Node 3 fails the SHA-256 check against the law database. The Coordinator stops before replicating the error.')],
    ]],
    target: [tr('Node 2 báo ghi thành công. Làm sao phát hiện bản vừa ghi bị sai?', 'Node 2 acknowledged the write. How can we detect a corrupt copy?'), [
      ...copied, [tr('Giữ cách ly', 'Keep isolated'), tr('Giá trị đọc từ Node 2 khác bản nguồn. Coordinator không tính lượt chép này là thành công.', 'The readback from Node 2 differs from the source. The Coordinator does not count this as a successful copy.')],
    ]],
    ready: [tr('Sau khi chép đủ, cần xác nhận những gì để Node 2 được nhận truy vấn trở lại?', 'Once backfill is complete, what must we confirm before Node 2 serves queries again?'), [
      ...save,
      [tr('Bỏ cách ly', 'Reopen'), tr('Tệp trạng thái đã lưu UUID được xác minh. Coordinator cho phép đọc Node 2 trở lại.', 'The state file now holds the verified UUID. The Coordinator allows reads from Node 2 again.')],
      [tr('Thử đọc', 'Test read'), tr('Trong lượt minh họa này, Coordinator chọn Node 2 để tìm kiếm cụm 10.', 'In this example the Coordinator selects Node 2 to search cluster 10.')],
      [tr('Nhận kết quả', 'Get results'), tr('Node 2 trả ID và điểm tương đồng. Cụm 10 lại có hai nơi có thể phục vụ truy vấn.', 'Node 2 returns IDs and similarity scores. Both copies of cluster 10 can now serve queries.')],
    ]],
    changed: [tr('Thư mục dữ liệu bị thay giữa lượt sửa. Kết quả kiểm tra cũ còn dùng được không?', 'The data directory changed during repair. Can we still rely on the old verification?'), [
      [tr('Kiểm UUID', 'Check UUID'), tr('Heartbeat báo UUID khác lúc bắt đầu. Coordinator giữ cách ly vì dữ liệu đã kiểm thuộc thư mục cũ.', 'The heartbeat reports a different UUID. Node 2 stays isolated because verification covered the old directory.')],
    ]],
    save: [tr('Khi bật ghim kho, nếu không lưu được UUID đã kiểm tra thì có thể mở đọc không?', 'With pinning enabled, can reads resume if the verified UUID cannot be saved?'), [
      ...save, [tr('Lỗi ghi tệp', 'Write failed'), tr('Đĩa đầy khiến thao tác ghi thất bại. Coordinator giữ UUID cũ và tiếp tục chặn đọc Node 2.', 'The disk is full. The Coordinator retains the old UUID and continues to block reads from Node 2.')],
    ]],
    cache: [tr('Đã có vector câu hỏi trong cache. Nếu cả hai bản của cụm 10 bị cách ly thì tra cứu được không?', 'The query vector is cached. Can we search if both copies of cluster 10 are isolated?'), [
      [tr('Gửi câu hỏi', 'Send query'), tr('Coordinator gửi câu hỏi tới API Embedding để lấy vector truy vấn.', 'The Coordinator sends the question to the Embedding API for a query vector.')],
      [tr('Tra RAM', 'Check RAM'), tr('Embedding tìm khóa của câu hỏi trong bộ đệm L1.', 'The Embedding Service looks up the question key in L1.')],
      [tr('Trượt L1', 'L1 miss'), tr('RAM trống sau khi khởi động lại. Embedding cần tra tiếp bộ đệm trên đĩa.', 'RAM is empty after restart. The service must check the disk cache.')],
      [tr('Tra SQLite', 'Check SQLite'), tr('Embedding dùng cùng khóa để tìm vector còn hạn trong L2.', 'The Embedding Service uses the same key to look for an unexpired vector in L2.')],
      [tr('Trúng L2', 'L2 hit'), tr('SQLite trả vector câu hỏi đã lưu, bỏ qua bước tính trên GPU.', 'SQLite returns the cached query vector, skipping GPU computation.')],
      [tr('Nạp lại RAM', 'Warm RAM'), tr('Embedding ghi vector từ L2 vào L1 để phục vụ lần hỏi sau.', 'The Embedding Service writes the vector from L2 into L1 for future requests.')],
      [tr('Thiếu tuyến', 'No route'), tr('Coordinator nhận vector nhưng cả Node 2 và Node 3 đều bị cách ly. Cụm 10 không đọc được nên trả HTTP 503.', 'The Coordinator receives the query vector but Nodes 2 and 3 are isolated. Cluster 10 is unreadable, so search returns HTTP 503.')],
    ]],
  } satisfies Record<string, [string, Stages]>
  const summaries: Record<keyof typeof cases, string> = {
    quarantine: tr('UUID đổi → cách ly Node 2 → đọc bản sao trên Node 3. Tra cứu vẫn tiếp tục trong khi kiểm tra kho mới.', 'UUID changed → isolate Node 2 → read from Node 3. Search continues while the new store is checked.'),
    legacy: tr('Lấy ID dự kiến → liệt kê ID trên node → tìm phần thiếu. Đây là cơ sở để chép bù đúng dữ liệu.', 'Load expected IDs → list local IDs → identify gaps. The difference guides repair.'),
    pinned: tr('Lấy mã gốc → đọc vector → so SHA-256. Phép so này phát hiện sai nội dung ngay cả khi đủ ID.', 'Load reference hashes → read vectors → compare SHA-256. This catches corruption even when all IDs exist.'),
    marker: tr('Kiểm tra thế hệ dữ liệu trước khi chép. Nếu khác kho đã ghim, dừng để tránh trộn hai phiên.', 'Check dataset identity before copying. A pin mismatch stops different versions from mixing.'),
    inventory: tr('So danh mục với Node 2 → kiểm tra 900001 → xác định chỉ thiếu 900002. Bước kế tiếp chỉ cần lấy một bản.', 'Compare catalog and Node 2 → verify 900001 → identify missing 900002. Only one copy needs repair.'),
    dry: tr('Đối chiếu → xác minh bản hiện có → báo thiếu 900002. Lượt thử giữ nguyên dữ liệu.', 'Compare → verify existing copy → report missing 900002. A dry run leaves the data intact.'),
    existing: tr('Đủ ID → đọc nội dung → phát hiện lệch SHA-256. Node 2 vẫn bị cách ly vì một bản sai.', 'All IDs present → read content → detect hash mismatch. One bad copy keeps Node 2 isolated.'),
    locked: tr('Xin khóa → quá thời hạn → hoãn sửa. Chờ lượt nạp hoàn tất để tránh đối chiếu khi dữ liệu đang thay đổi.', 'Request lock → timeout → defer repair. Wait until ingestion finishes so the catalog stays stable.'),
    copied: tr('Kiểm tra nguồn ở Node 3 → ghi sang Node 2 → nhận xác nhận → đọc lại và so hai bản. Chỉ tính thành công khi nội dung khớp.', 'Verify Node 3 → write to Node 2 → receive ACK → read back and compare. Only matching data counts as repaired.'),
    missing: tr('Kiểm tra bản sao → phát hiện mất cả hai bản → tìm bản lưu hoặc sinh lại. Phải xác minh nguồn trước khi ghi.', 'Check replica → both missing → look for a backup or regenerate. Verify the source before writing.'),
    source: tr('Đọc bản nguồn → so mã gốc → dừng ghi khi lệch. Bản sai ở Node 3 không lan sang Node 2.', 'Read source → compare hash → block a mismatch. The corrupt copy stays off Node 2.'),
    target: tr('Ghi bù → nhận xác nhận → đọc lại thấy sai. Node 2 tiếp tục bị cách ly dù đã báo ghi thành công.', 'Write → receive ACK → readback mismatch. Node 2 stays isolated despite acknowledging the write.'),
    ready: tr('Kiểm tra dữ liệu và UUID → lưu trạng thái → mở tuyến → thử đọc. Cụm 10 lại có hai bản phục vụ tra cứu.', 'Verify data and UUID → save state → reopen route → test read. Both copies of cluster 10 can serve queries.'),
    changed: tr('Phát hiện UUID mới → bỏ kết quả kiểm tra cũ → giữ cách ly cho đến khi xác minh lại đúng kho.', 'Detect new UUID → discard old checks → keep the store isolated until verified again.'),
    save: tr('Ghi UUID thất bại → giữ trạng thái cũ → chặn đọc. Với kho đã ghim, cần lưu được trạng thái trước khi mở lại.', 'UUID write fails → retain old state → block reads. A pinned corpus requires persisted state before reopening.'),
    cache: tr('Trượt RAM → trúng SQLite → nạp lại RAM → thiếu tuyến đọc. Vector câu hỏi không thay thế được dữ liệu luật.', 'RAM miss → SQLite hit → refill RAM → no read route. A query vector cannot replace stored law data.'),
  }
  const key = id as keyof typeof cases
  const [problem, stages] = cases[key]
  return { problem, stages, recap: summaries[key] }
}

export function repairGuide(scenario: Scenario, index: number, step: Step): Guide {
  if (scenario.lab === 'backup') return backupGuide(index)
  if (scenario.lab === 'scan') return scanGuide(index, step)
  const choice = recoveryCases[index].find(item => item.step === step)!
  return recoveryGuide(choice.id)
}
