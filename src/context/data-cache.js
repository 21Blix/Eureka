// One instance per signed-in account. A save can finish while history is loading.
export function createSessionHistory(read, publish) {
  const sessions = new Map();
  let request;

  function load() {
    if (!request) {
      request = read().then(rows => {
        for (const row of rows) sessions.set(row.id, row);
        publish(Array.from(sessions.values()));
      }).catch(error => {
        request = undefined;
        throw error;
      });
    }
    return request;
  }

  function add(session) {
    sessions.set(session.id, session);
    publish(Array.from(sessions.values()));
  }

  return { load, add };
}

export function changedFields(current, fields) {
  return Object.fromEntries(Object.entries(fields).filter(
    ([key, value]) => value !== undefined && current?.[key] !== value
  ));
}
