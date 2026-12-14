import { describe, expect, test } from "bun:test";

import { mount, unmount } from "redom";

import { getColoringCategories } from "../coloring/categories";
import type { KidsDocumentSummary } from "../documents";
import { $accountSync } from "../documents/accountWorkspace";
import { createDocumentBrowserDialogView } from "../view/DocumentBrowserDialogView";
import { createNewDocumentDialogView } from "../view/NewDocumentDialogView";

function createDocument(docUrl: string): KidsDocumentSummary {
  return {
    docUrl,
    mode: "normal",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    lastOpenedAt: "2026-01-01T00:00:00.000Z",
  };
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("NewDocumentDialogView", () => {
  test("SVG categories create a coloring document and expose artwork credits", () => {
    const created: unknown[] = [];
    const dialog = createNewDocumentDialogView({
      onClose() {},
      onCreate(request) {
        created.push(request);
      },
    });
    document.body.appendChild(dialog.el);
    dialog.setOpen(true, "coloring");
    expect(dialog.el.textContent).toContain("Pick something to color");
    const category = dialog.el.querySelector(
      '[data-new-document-category="dinosaurs"]',
    ) as HTMLButtonElement;
    category.click();
    expect(dialog.el.querySelector("a")?.textContent).toBe("Artwork credits");
    const page = dialog.el.querySelector(
      '[data-new-document-page="coloring/peaksel-dinosaurs/page-001.svg"]',
    ) as HTMLButtonElement;
    expect(page).not.toBeNull();
    page.click();
    expect(created).toEqual([
      {
        mode: "coloring",
        coloringPageId: "coloring/peaksel-dinosaurs/page-001.svg",
      },
    ]);
  });

  test("back returns from category page picker to root choices", () => {
    const created: Array<unknown> = [];
    const dialog = createNewDocumentDialogView({
      onClose: () => {},
      onCreate: (request) => {
        created.push(request);
      },
    });
    document.body.appendChild(dialog.el);

    dialog.setOpen(true);

    const volumeButton = dialog.el.querySelector(
      '[data-new-document-category="public-domain-review"]',
    ) as HTMLButtonElement | null;
    expect(volumeButton).not.toBeNull();
    volumeButton!.click();

    const backButton = dialog.el.querySelector(
      ".ds-dialog-scaffold__leading .ds-button",
    ) as HTMLButtonElement | null;
    expect(backButton).not.toBeNull();
    backButton!.click();

    const rootChoices = dialog.el.querySelector(
      ".kids-draw-new-document-dialog__choices",
    ) as HTMLElement | null;
    const pageView = dialog.el.querySelector(
      ".kids-draw-new-document-dialog__page-section",
    ) as HTMLElement | null;
    expect(rootChoices).not.toBeNull();
    expect(pageView).not.toBeNull();
    expect(rootChoices!.hidden).toBeFalse();
    expect(pageView!.hidden).toBeTrue();
    expect(created).toEqual([]);
  });

  test("selecting a category shows its name and page choices", () => {
    const dialog = createNewDocumentDialogView({
      onClose: () => {},
      onCreate: () => {},
    });
    document.body.appendChild(dialog.el);

    dialog.setOpen(true);

    const volumeButton = dialog.el.querySelector(
      '[data-new-document-category="public-domain-review"]',
    ) as HTMLButtonElement | null;
    expect(volumeButton).not.toBeNull();
    volumeButton!.click();

    const summaryTitle = dialog.el.querySelector(
      ".ds-dialog-scaffold__subtitle",
    ) as HTMLElement | null;
    const pageButton = dialog.el.querySelector(
      '[data-new-document-page="coloring/pdr-v1/page-001.webp"]',
    ) as HTMLButtonElement | null;

    expect(summaryTitle?.textContent).toBe("Public Domain Review");
    expect(dialog.el.textContent).not.toContain("Built in");
    expect(pageButton).not.toBeNull();
  });

  test("coloring previews use resolved asset URLs while page ids stay canonical", () => {
    const firstPage = getColoringCategories().find(
      (category) => category.id === "public-domain-review",
    )!.pages[0];
    const dialog = createNewDocumentDialogView({
      resolveAssetUrl: (src) => `https://assets.example.test/${src}`,
      onClose: () => {},
      onCreate: () => {},
    });
    document.body.appendChild(dialog.el);

    dialog.setOpen(true);

    const volumeButton = dialog.el.querySelector(
      '[data-new-document-category="public-domain-review"]',
    ) as HTMLButtonElement | null;
    const volumeImage = volumeButton?.querySelector("img") ?? null;
    expect(volumeImage?.src).toBe(
      `https://assets.example.test/${firstPage.previewSrc}`,
    );

    volumeButton!.click();

    const pageButton = dialog.el.querySelector(
      `[data-new-document-page="${firstPage.id}"]`,
    ) as HTMLButtonElement | null;
    const pageImage = pageButton?.querySelector("img") ?? null;

    expect(pageImage?.src).toBe(
      `https://assets.example.test/${firstPage.previewSrc}`,
    );
    expect(pageButton?.getAttribute("data-new-document-page")).toBe(
      firstPage.id,
    );
  });
});

describe("DocumentBrowserDialogView", () => {
  test("touch long-press opens preview", async () => {
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const doc = createDocument("doc://1");
    dialog.setOpen(true);
    dialog.setDocuments([doc]);
    dialog.setCurrentDocument(doc.docUrl);
    dialog.setThumbnailUrls(new Map([[doc.docUrl, "blob://thumb"]]));
    dialog.setClaimableDocuments(new Set());

    const openButton = dialog.el.querySelector(
      `[data-document-browser-open="${doc.docUrl}"]`,
    ) as HTMLElement | null;
    expect(openButton).not.toBeNull();

    openButton!.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "touch",
        pointerId: 1,
      }),
    );

    await waitMs(360);

    const preview = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__preview",
    ) as HTMLElement | null;
    expect(preview).not.toBeNull();
    expect(preview!.hidden).toBeFalse();
  });

  test("pointerup after preview suppresses next open once", async () => {
    const opened: string[] = [];
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: (docUrl) => {
        opened.push(docUrl);
      },
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const doc = createDocument("doc://2");
    dialog.setOpen(true);
    dialog.setDocuments([doc]);
    dialog.setCurrentDocument(doc.docUrl);
    dialog.setThumbnailUrls(new Map([[doc.docUrl, "blob://thumb"]]));
    dialog.setClaimableDocuments(new Set());

    const openButton = dialog.el.querySelector(
      `[data-document-browser-open="${doc.docUrl}"]`,
    ) as HTMLElement | null;
    expect(openButton).not.toBeNull();

    openButton!.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "touch",
        pointerId: 2,
      }),
    );
    await waitMs(360);
    openButton!.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerType: "touch",
        pointerId: 2,
      }),
    );

    openButton!.click();
    expect(opened).toEqual([]);

    openButton!.click();
    expect(opened).toEqual([doc.docUrl]);
  });

  test("closing dialog clears pending long-press timer", async () => {
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const doc = createDocument("doc://3");
    dialog.setOpen(true);
    dialog.setDocuments([doc]);
    dialog.setCurrentDocument(doc.docUrl);
    dialog.setThumbnailUrls(new Map([[doc.docUrl, "blob://thumb"]]));
    dialog.setClaimableDocuments(new Set());

    const openButton = dialog.el.querySelector(
      `[data-document-browser-open="${doc.docUrl}"]`,
    ) as HTMLElement | null;
    expect(openButton).not.toBeNull();

    openButton!.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "touch",
        pointerId: 3,
      }),
    );
    dialog.setOpen(false);
    await waitMs(360);

    const preview = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__preview",
    ) as HTMLElement | null;
    expect(preview).not.toBeNull();
    expect(preview!.hidden).toBeTrue();
  });

  test("account saving is automatic rather than a per-drawing action", () => {
    const claimed: string[] = [];
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: (docUrl) => {
        claimed.push(docUrl);
      },
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const doc = createDocument("doc://claimable");
    dialog.setOpen(true);
    dialog.setDocuments([doc]);
    dialog.setCurrentDocument(doc.docUrl);
    dialog.setThumbnailUrls(new Map());
    dialog.setClaimableDocuments(new Set([doc.docUrl]));

    const claimButton = dialog.el.querySelector(
      `[data-document-browser-claim="${doc.docUrl}"]`,
    ) as HTMLButtonElement | null;
    expect(claimButton).toBeNull();
    expect(claimed).toEqual([]);
  });

  test("document tiles identify the open drawing and show storage status for others", () => {
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const localDoc = createDocument("doc://local");
    const sharedDoc = {
      ...createDocument("doc://shared"),
      collaborative: true,
      collabDocUrl: "automerge:shared-1",
      joinSecret: "share-link",
    };
    dialog.setOpen(true);
    dialog.setDocuments([localDoc, sharedDoc]);
    dialog.setCurrentDocument(localDoc.docUrl);
    dialog.setThumbnailUrls(new Map());
    dialog.setClaimableDocuments(new Set());

    const statuses = Array.from(
      dialog.el.querySelectorAll(".ds-thumbnail-tile__badge"),
    ).map((element) => ({
      text: element.textContent,
      shared: element.getAttribute("data-tone") === "positive",
    }));

    expect(statuses).toEqual([
      { text: "Currently open", shared: false },
      { text: "Shared", shared: true },
    ]);
    dialog.setCurrentDocument(null);
    expect(
      dialog.el.querySelector(".ds-thumbnail-tile__badge")?.textContent,
    ).toBe("");
  });

  test("initial loading shows loading state before any documents exist", () => {
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    dialog.setOpen(true);

    dialog.setLoading(true);

    const loading = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__loading",
    ) as HTMLElement | null;
    const grid = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__grid",
    ) as HTMLElement | null;
    expect(loading).not.toBeNull();
    expect(loading?.hidden).toBeFalse();
    expect(grid).not.toBeNull();
    expect(grid?.hidden).toBeTrue();

    dialog.setLoading(false);

    expect(loading?.hidden).toBeTrue();
  });

  test("reload loading keeps existing grid visible", () => {
    const dialog = createDocumentBrowserDialogView({
      onClose: () => {},
      onOpenCreateDialog: () => {},
      onOpenDocument: () => {},
      onClaimDocument: () => {},
      onDeleteDocument: () => {},
    });
    document.body.appendChild(dialog.el);

    const doc = createDocument("doc://visible");
    dialog.setOpen(true);
    dialog.setDocuments([doc]);
    dialog.setCurrentDocument(doc.docUrl);
    dialog.setThumbnailUrls(new Map());
    dialog.setClaimableDocuments(new Set());

    const grid = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__grid",
    ) as HTMLElement | null;
    const loading = dialog.el.querySelector(
      ".kids-draw-document-browser-dialog__loading",
    ) as HTMLElement | null;
    expect(grid).not.toBeNull();
    expect(loading).not.toBeNull();

    dialog.setLoading(true);

    expect(grid?.hidden).toBeFalse();
    expect(loading?.hidden).toBeTrue();
  });
});

test("document browser reflects account state in status and save actions", () => {
  const dialog = createDocumentBrowserDialogView({
    onClose() {},
    onOpenCreateDialog() {},
    onOpenDocument() {},
    onDeleteDocument() {},
  });
  const doc = {
    ...createDocument("doc://shared"),
    collaborative: true,
    joinSecret: "join",
  };
  dialog.setDocuments([doc]);
  dialog.setClaimableDocuments(new Set([doc.docUrl]));
  const action = () =>
    dialog.el.querySelector<HTMLButtonElement>(
      `[data-document-browser-claim="${doc.docUrl}"]`,
    )!;
  dialog.setAccountState({
    status: "signed-out",
    userId: null,
    username: null,
    busy: false,
    error: null,
  });
  expect(dialog.el.textContent).toContain("Drawings are saved on this device.");
  expect(action()).toBeNull();
  dialog.setAccountState({
    status: "signed-in",
    userId: "pat",
    username: "Pat",
    busy: false,
    error: null,
  });
  expect(dialog.el.textContent).toContain("Signed in as Pat");
  expect(action()).toBeNull();
  expect(dialog.el.textContent).toContain("Sign out");
  dialog.setAccountState({
    status: "unavailable",
    userId: null,
    username: null,
    busy: false,
    error: "Offline",
  });
  expect(action()).toBeNull();
  expect(dialog.el.textContent).toContain("Try again");
  dialog.setDocuments([{ ...doc, accountAttached: true }]);
  dialog.setClaimableDocuments(new Set());
  expect(dialog.el.textContent).toContain("Shared");
  expect(action()).toBeNull();
});

test("coloring entry hides the blank choice and creates only after choosing a page", () => {
  const created: unknown[] = [];
  const view = createNewDocumentDialogView({
    onClose() {},
    onCreate(request) {
      created.push(request);
    },
  });
  document.body.append(view.el);
  view.setOpen(true, "coloring");
  expect(view.el.textContent).toContain("Pick something to color");
  expect(
    view.el.querySelector<HTMLElement>(
      ".kids-draw-new-document-dialog__blank-choice",
    )?.hidden,
  ).toBe(true);
  view.el
    .querySelector<HTMLButtonElement>("[data-new-document-category]")!
    .click();
  expect(created).toEqual([]);
  view.el.querySelector<HTMLButtonElement>("[data-new-document-page]")!.click();
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ mode: "coloring" });
  view.setOpen(false);
  view.setOpen(true);
  expect(
    view.el.querySelector<HTMLElement>(
      ".kids-draw-new-document-dialog__blank-choice",
    )?.hidden,
  ).toBe(false);
  view.el.remove();
});

test("document dialogs honor open requests made before mounting and close on removal", () => {
  const dialogs = [
    createNewDocumentDialogView({ onClose() {}, onCreate() {} }),
    createDocumentBrowserDialogView({
      onClose() {},
      onOpenCreateDialog() {},
      onOpenDocument() {},
      onDeleteDocument() {},
    }),
  ];
  for (const dialog of dialogs) {
    dialog.setOpen(true);
    const modal = dialog.el.querySelector("dialog")!;
    expect(modal.open).toBeFalse();
    mount(document.body, dialog);
    try {
      expect(modal.open).toBeTrue();
    } finally {
      unmount(document.body, dialog);
    }
    expect(modal.open).toBeFalse();
    expect(dialog.isOpen()).toBeFalse();
  }
});

test("account sync notice follows the browser footer lifetime and retries errors", () => {
  const dialog = createDocumentBrowserDialogView({
    onClose() {},
    onOpenCreateDialog() {},
    onOpenDocument() {},
    onDeleteDocument() {},
  });
  const account = {
    status: "signed-in" as const,
    userId: "pat",
    username: "Pat",
    busy: false,
    error: null,
  };
  const initial = $accountSync.get();
  const listeners = $accountSync.lc;
  let retries = 0;
  const retry = () => retries++;
  window.addEventListener("drawing-sync-retry", retry);
  try {
    mount(document.body, dialog);
    expect($accountSync.lc).toBe(listeners);
    dialog.setAccountState(account);
    expect($accountSync.lc).toBe(listeners + 1);
    const notice = dialog.el.querySelector<HTMLElement>('[role="status"]')!;
    $accountSync.set({ busy: false, error: "Sync failed" });
    expect(notice.hidden).toBeFalse();
    expect(notice.textContent).toContain("Sync failed");
    notice.querySelector("button")!.click();
    expect(retries).toBe(1);
    dialog.setAccountState(null);
    expect($accountSync.lc).toBe(listeners);
    $accountSync.set({ busy: false, error: null });
    expect(notice.textContent).toContain("Sync failed");
    dialog.setAccountState(account);
    expect($accountSync.lc).toBe(listeners + 1);
    expect(notice.hidden).toBeTrue();
    expect(notice.textContent).toBe("");
    dialog.setOpen(true);
    unmount(document.body, dialog);
    expect(dialog.el.querySelector("dialog")!.open).toBeFalse();
    expect($accountSync.lc).toBe(listeners);
    $accountSync.set({ busy: false, error: "Still offline" });
    mount(document.body, dialog);
    expect($accountSync.lc).toBe(listeners + 1);
    expect(notice.textContent).toContain("Still offline");
  } finally {
    if (dialog.el.isConnected) unmount(document.body, dialog);
    window.removeEventListener("drawing-sync-retry", retry);
    $accountSync.set(initial);
  }
  expect($accountSync.lc).toBe(listeners);
});
