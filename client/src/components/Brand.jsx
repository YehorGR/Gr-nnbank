import { Landmark } from 'lucide-react';

export default function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true"><Landmark size={20} /></span>
      <strong>GrønnBank AS</strong>
    </div>
  );
}
