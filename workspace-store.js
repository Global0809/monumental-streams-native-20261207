const databaseName = 'aicanfeel.monumental.integrated.workspace.v1';
const storeName = 'workspace';
const recordKey = 'active';

export function createWorkspaceStore() {
  let connection;

  function forget(pending) {
    if (connection === pending) connection = undefined;
  }

  function connect() {
    if (connection) return connection;
    if (!globalThis.indexedDB) throw new Error('This browser could not open the Monumental workspace storage.');
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    const pending = new Promise((resolve, reject) => {
      request.addEventListener('upgradeneeded', () => {
        request.result.createObjectStore(storeName);
      }, { once: true });
      request.addEventListener('blocked', () => {
        blocked = true;
        reject(new Error('Another tab is holding the Monumental workspace open. Close it and try again.'));
      }, { once: true });
      request.addEventListener('error', () => reject(request.error), { once: true });
      request.addEventListener('success', () => {
        const database = request.result;
        if (blocked) {
          database.close();
          return;
        }
        database.addEventListener('versionchange', () => {
          database.close();
          forget(pending);
        }, { once: true });
        database.addEventListener('close', () => forget(pending), { once: true });
        resolve(database);
      }, { once: true });
    });
    connection = pending;
    pending.catch(() => forget(pending));
    return pending;
  }

  async function transact(update) {
    const pending = connect();
    const database = await pending;
    let transaction;
    try {
      transaction = database.transaction(storeName, 'readwrite', { durability: 'strict' });
    } catch (error) {
      if (error.name === 'InvalidStateError') forget(pending);
      throw error;
    }

    return new Promise((resolve, reject) => {
      let result;
      let failure;
      transaction.addEventListener('complete', () => resolve(result), { once: true });
      transaction.addEventListener('abort', () => {
        reject(failure ?? transaction.error ?? new Error('The browser could not commit the workspace change.'));
      }, { once: true });

      const records = transaction.objectStore(storeName);
      const read = records.get(recordKey);
      read.addEventListener('success', () => {
        try {
          // Run the merge and enqueue its write while the read transaction is active.
          result = update(read.result);
          if (result !== read.result) records.put(result, recordKey);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      }, { once: true });
    });
  }

  return { transact };
}
