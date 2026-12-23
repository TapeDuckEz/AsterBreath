import * as SQLite from "expo-sqlite";
import {makeSqlStore,type Store} from "./repository";
let store:Promise<Store>|undefined;
export function getStore():Promise<Store>{
 if(!store)store=SQLite.openDatabaseAsync("breathflow.db").then(db=>makeSqlStore(db)).catch(e=>{store=undefined;throw e;});
 return store;
}
