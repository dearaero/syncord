/**
 * A read-only view of a Discord record with some fields replaced. A copy would break the
 * record's class (private fields, getters), so every other read goes to the real record and
 * prototype methods run bound to it. Frozen fields cannot be faked by a Proxy: those records
 * come back unchanged.
 */
function overlay<T extends object>(record: T, fields: Record<string, unknown>): T {
  for (const key of Object.keys(fields)) {
    const own = Object.getOwnPropertyDescriptor(record, key);
    if (own && !own.configurable && !own.writable) return record;
  }
  const bound = new WeakMap<Function, Function>();
  return new Proxy(record, {
    get(target, key) {
      if (typeof key === "string" && Object.prototype.hasOwnProperty.call(fields, key)) return fields[key];
      const value: unknown = Reflect.get(target, key, target);
      if (typeof value !== "function" || key === "constructor" || Object.prototype.hasOwnProperty.call(target, key)) return value;
      let fn = bound.get(value);
      if (!fn) { fn = value.bind(target) as Function; bound.set(value, fn); }
      return fn;
    },
  });
}

type Names = { username?: unknown; globalName?: unknown };

/**
 * The user with username and display name swapped. Discord renders `globalName ?? username`,
 * so the view shows the username there and the display name wherever `username` is shown.
 * Users without a display name come back as they are, keeping their identity.
 */
export function swappedUser<T extends object>(user: T): T {
  const { username, globalName } = user as Names;
  if (typeof username !== "string" || !username) return user;
  if (typeof globalName !== "string" || !globalName || globalName === username) return user;
  return overlay(user, { globalName: username, username: globalName });
}

/** A guild member whose nickname is the account's username, so guild views show the username too. */
export function memberWithNick<T extends object>(member: T, username: string): T {
  if ((member as { nick?: unknown }).nick === username) return member;
  return overlay(member, { nick: username });
}

/**
 * Same input, same output object: React and Flux compare by identity, so a fresh view per
 * read would re-render every subscriber. Records are replaced, never mutated, on change.
 */
export function cached<K extends object, V>(make: (key: K) => V): (key: K) => V {
  const memo = new WeakMap<K, V>();
  return key => {
    if (memo.has(key)) return memo.get(key) as V;
    const value = make(key);
    memo.set(key, value);
    return value;
  };
}
