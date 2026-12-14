import { el, setChildren } from "redom";

import { $accountSync, retryAccountSync } from "../documents/accountWorkspace";
import { bindAtom } from "./atomBindings";

/** Only problems need a persistent place in the drawing UI. */
export class AccountSyncNotice {
  readonly el = el("div", { role: "status" });
  bind() {
    return bindAtom($accountSync, ({ error }) => {
      this.el.hidden = !error;
      setChildren(
        this.el,
        error
          ? [
              el("span", error),
              el(
                "button.ds-button",
                { type: "button", onclick: retryAccountSync },
                "Try again",
              ),
            ]
          : [],
      );
    });
  }
}
