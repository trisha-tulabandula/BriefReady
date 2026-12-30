import SectionCard from './SectionCard.jsx';
import FindingItemCard from './FindingItemCard.jsx';

// Displays Constraints, Deadlines, and Responsibilities clearly inside the layered lavender theme.
export default function ConstraintsResponsibilitiesSection({
  items,
  deadlines = [],
  selectedId,
  onSelect,
}) {
  const deadlineCards = deadlines.map((dl, idx) => ({
    ...dl,
    id: dl.id || `dl-${idx + 1}`,
    type: 'Deadline',
    label: dl.label || 'Timeline',
    detail: dl.note ? `${dl.statedDate} — ${dl.note}` : dl.statedDate,
  }));

  const combined = [...deadlineCards, ...items];

  return (
    <SectionCard
      id="section-constraints"
      title="Constraints, Deadlines & Responsibilities"
      subtitle="Explicit boundaries, dates, and owners. Anything unmentioned stays To be confirmed."
      count={combined.length}
      countTone="lavender"
    >
      {combined.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-3 text-xs italic text-ws-muted">
          No constraints, deadlines, or responsibilities identified yet.
        </p>
      ) : (
        <div className="space-y-3">
          {combined.map((item) => (
            <FindingItemCard
              key={item.id}
              item={item}
              extraBadges={[item.type]}
              title={item.label}
              description={
                item.owner && item.type === 'Responsibility'
                  ? `Owner: ${item.owner} — ${item.detail}`
                  : item.detail
              }
              isSelected={selectedId === item.id}
              onSelect={() =>
                onSelect({
                  ...item,
                  label: item.type,
                  title: item.label,
                })
              }
            />
          ))}
        </div>
      )}
    </SectionCard>
  );
}
