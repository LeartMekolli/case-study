import { useOthersMapped, useSelf } from "@liveblocks/react/suspense";

/** How many avatars to show before "+N". */
const MAX_SHOWN = 3;

/**
 * Who's in the room: you first, then the others, up to MAX_SHOWN avatars,
 * then "+N" for the rest. Hovering an avatar shows the name.
 */
export function Avatars() {
  // Only names and avatars: selecting just `info` means cursor moves
  // (which change presence, not info) don't re-render this.
  const me = useSelf((self) => self.info);
  const others = useOthersMapped((other) => other.info);

  const everyone = [
    { key: "me", name: `${me.name} (you)`, avatar: me.avatar },
    ...others.map(([connectionId, info]) => ({
      key: String(connectionId),
      name: info.name,
      avatar: info.avatar,
    })),
  ];
  const shown = everyone.slice(0, MAX_SHOWN);
  const extra = everyone.length - shown.length;

  return (
    <div className="avatars">
      {shown.map((person) => (
        <img
          key={person.key}
          className="avatar"
          src={person.avatar}
          alt={person.name}
          title={person.name}
        />
      ))}
      {extra > 0 && (
        <span className="avatar avatar-more" title={`${extra} more`}>
          +{extra}
        </span>
      )}
    </div>
  );
}
