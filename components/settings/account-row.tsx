// Pieces shared by the rows of the Settings > Account card.

export const ROW = "flex flex-col gap-4 px-5 py-4";
export const GENERIC_ERROR = "Something went wrong. Try again in a moment.";

export function RowHeading({
  title,
  description,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div>
      <div className="font-medium">{title}</div>
      {description && (
        <div className="mt-0.5 text-[13px] text-ink-3">{description}</div>
      )}
    </div>
  );
}

export function Success({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="text-[13px] text-primary-text">
      {children}
    </p>
  );
}
