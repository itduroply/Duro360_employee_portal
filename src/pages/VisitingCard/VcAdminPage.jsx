import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import VcGate, { useVcRights } from './VcGate.jsx';
import ReviewPanel from './ReviewPanel.jsx';

export default function VcAdminPage() {
  const { refresh } = useVcRights();
  return (
    <ModulePage title="Admin Desk" live>
      <VcGate need="admin">
        <ReviewPanel mode="admin" onChanged={refresh} />
      </VcGate>
    </ModulePage>
  );
}
