import init from "sql.js";
import wasmBinary from "sql.js/dist/sql-wasm-browser.wasm";
import { get, set } from "idb-keyval";

const legacy = "nge-v1",
  slot = "senggol.sqlite";
export async function openSave() {
  const SQL = await init({ wasmBinary });
  const bytes = await get(slot);
  const db = new SQL.Database(bytes);
  db.run(
    "CREATE TABLE IF NOT EXISTS saves(id INTEGER PRIMARY KEY, day INTEGER, stage INTEGER, data TEXT)",
  );
  function read() {
    const row = db.exec("SELECT data FROM saves WHERE id=1")[0];
    return row ? JSON.parse(row.values[0][0]) : null;
  }
  function write(state) {
    // Keep derived scene data out of the database.
    const { residents, goal, cargo, rain, price, title, ...data } = state;
    db.run("INSERT OR REPLACE INTO saves VALUES(1,?,?,?)", [
      Math.floor(state.time / 1440),
      state.stage,
      JSON.stringify(data),
    ]);
    return set(slot, db.export());
  }
  if (!bytes && localStorage.getItem(legacy)) {
    const raw = localStorage.getItem(legacy);
    localStorage.setItem("nge-backup-v1", raw);
    const old = JSON.parse(raw);
    if (!Number.isInteger(old.stage) || old.stage < 0 || old.stage > 20)
      throw Error("Progres lama tidak valid");
    await write(old);
  }
  return { read, write };
}
