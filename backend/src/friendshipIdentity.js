export function userIdentityAliases(user, additionalIds = []) {
  const aliases = [...additionalIds, user?._id, user?.id];
  for (const value of [user?.name, user?.displayName, user?.email]) {
    if (value) {
      aliases.push(String(value), String(value).toLowerCase());
    }
  }
  return Array.from(new Set(aliases.filter(Boolean).map(String)));
}
