import { Bell, Droplet, Dumbbell, Flame, Megaphone, Moon, PartyPopper, Utensils } from "lucide-react";

const ICON = { announcement: Megaphone, meal: Utensils, water: Droplet, workout: Dumbbell, sleep: Moon, good: PartyPopper };

export default function NotificationsTab({ reminders, busy, onAction }) {
  const todo = reminders.filter((r) => r.kind !== "good" && r.kind !== "announcement");
  return (
    <div className="ntab">
      <section className="tile-card ntab__summary" aria-live="polite">
        <span className="empty-state__icon" aria-hidden="true"><Bell size={22} /></span>
        <div>
          <h2 className="app-heading--compact">{todo.length ? `${todo.length} thing${todo.length === 1 ? "" : "s"} to do` : "You're all caught up"}</h2>
          <p className="text-caption">{todo.length ? "Reminders for your day, based on your plan." : "Nothing is waiting for you right now."}</p>
        </div>
      </section>

      {reminders.length === 0 ? (
        <div className="empty-state"><p>No notifications yet. Come back later in the day.</p></div>
      ) : (
        <ul className="nlist" role="list">
          {reminders.map((r) => {
            const Icon = ICON[r.kind] ?? Flame;
            return (
              <li key={r.id} className={`tile-card nitem nitem--${r.kind}`}>
                <span className="nitem__icon" aria-hidden="true"><Icon size={20} /></span>
                <div className="flex-1 min-w-0">
                  <h3 className="nitem__title">{r.title}</h3>
                  <p className="text-caption">{r.text}</p>
                </div>
                {r.action && <button type="button" className="btn btn--outline btn--sm" disabled={busy} onClick={() => onAction(r.action)}>{r.action.label}</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
