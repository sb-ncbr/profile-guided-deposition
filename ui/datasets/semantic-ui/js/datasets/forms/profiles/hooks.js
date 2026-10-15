import { useEffect, useState } from "react";
import { useFormikContext } from "formik";
import { useSelector } from "react-redux";
import { checkDeposit } from "./logic.mjs";

let request;

function fetchConfiguration() {
  if (!request) {
    request = fetch("/api/deposition-profiles").then((response) => {
      if (!response.ok) throw new Error(`Deposition profiles: HTTP ${response.status}`);
      return response.json();
    });
  }
  return request;
}

function useConfiguration() {
  const [state, setState] = useState({ configuration: null, error: "" });
  useEffect(() => {
    let active = true;
    fetchConfiguration().then(
      (configuration) => active && setState({ configuration, error: "" }),
      (problem) => active && setState({ configuration: null, error: problem.message }),
    );
    return () => {
      active = false;
    };
  }, []);
  return state;
}

/** Configuration, uploaded files and the current check result for the deposit form. */
export function useDepositionCheck(record) {
  const { values } = useFormikContext();
  const uploaded = useSelector((state) => state.files?.entries);
  const { configuration, error } = useConfiguration();

  const inventory = uploaded ?? record?.files?.entries ?? [];
  const entries = Array.isArray(inventory)
    ? inventory
    : Object.entries(inventory).map(([key, value]) => ({ ...value, key }));
  const name = (file) => file.key ?? file.name;
  // Files still uploading are listed but do not count until they finish.
  const present = new Set(entries.map(name).filter(Boolean));
  const keys = [...new Set(entries.filter((file) => !file.status || ["finished", "completed"].includes(file.status))
    .map(name).filter(Boolean))];

  const metadata = values.metadata ?? {};
  const filesEnabled = values.files?.enabled ?? true;
  const result = configuration ? checkDeposit(configuration, metadata, keys) : { errors: [], counts: {} };
  return { configuration, error, metadata, filesEnabled, present, keys, result };
}
