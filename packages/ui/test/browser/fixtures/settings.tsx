import '../../../tokens/index.css';
import '../../../components/components.css';
import { createRoot } from 'react-dom/client';
import { Dialog, Divider, GroupNav, SegmentedControl, SettingRow } from '../../../react/index.ts';

const LONG_LABEL =
  'Giới hạn số khung hình mỗi giây khi máy đang chạy bằng pin và màn hình đang ở độ phân giải cao nhất Siêuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuudài';

function Quality({ label }: { label: string }) {
  return (
    <SegmentedControl
      label={label}
      defaultValue="medium"
      options={[
        { value: 'low', label: 'Thấp' },
        { value: 'medium', label: 'Vừa' },
        { value: 'high', label: 'Cao' },
      ]}
    />
  );
}

const container = document.getElementById('root');
if (container)
  createRoot(container).render(
    <Dialog
      size="xl"
      open
      onClose={() => undefined}
      title="Cài đặt"
      titleId="settings-title"
      titleLevel={2}
      closeLabel="Đóng"
    >
      <GroupNav
        label="Nhóm cài đặt"
        lockedLabel="Sau"
        items={[
          {
            value: 'graphics',
            label: 'Đồ hoạ',
            description: 'Áp ngay khi đổi.',
            content: (
              <>
                <SettingRow label="Mức chất lượng" control={<Quality label="Mức chất lượng" />} />
                <Divider />
                <SettingRow
                  data-row="long"
                  label={LONG_LABEL}
                  description={LONG_LABEL}
                  control={<Quality label="Giới hạn khung hình" />}
                />
              </>
            ),
          },
          { value: 'interface', label: 'Giao diện', content: <p>Giao diện</p> },
          { value: 'audio', label: 'Âm thanh', locked: true },
          { value: 'voice', label: 'Micro và giọng', locked: true },
          { value: 'sharing', label: 'Màn hình và chia sẻ', locked: true },
          { value: 'privacy', label: 'Riêng tư', locked: true },
          { value: 'notices', label: 'Thông báo', locked: true },
          { value: 'controls', label: 'Điều khiển', content: <p>Điều khiển</p> },
        ]}
      />
    </Dialog>,
  );
