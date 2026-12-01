import ModulePage from '../../components/ModulePage/ModulePage.jsx';
import VcGate, { useVcRights } from './VcGate.jsx';
import ReviewPanel from './ReviewPanel.jsx';

export default function VcApprovalsPage() {
  const { refresh } = useVcRights();
  return (
    <ModulePage title="My Approvals" live>
      <VcGate need="approve">
        <ReviewPanel mode="manager" onChanged={refresh} />
      </VcGate>
    </ModulePage>
  );
}
