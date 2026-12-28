import { afterEach, describe, expect, test } from "bun:test";

import { indexedDB as fakeIndexedDB } from "fake-indexeddb";

import { createLocalDocumentBackend } from "../documents";

async function deleteDatabase(databaseName: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(databaseName);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("deleteDatabase blocked"));
  });
}

describe("document backends", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else Reflect.deleteProperty(globalThis, "indexedDB");
  });

  test("local backend supports document CRUD, current document pointer, and thumbnails", async () => {
    const currentDocStorageKey = `kids-draw-doc-url-test-${Math.random()}`;
    const backend = createLocalDocumentBackend({
      currentDocStorageKey,
      databaseName: `kids-draw-documents-test-${Math.random()}`,
    });

    const created = await backend.createDocument({
      docUrl: "automerge:test-local-doc",
      title: "My Drawing",
    });
    expect(created.docUrl).toBe("automerge:test-local-doc");
    expect(created.title).toBe("My Drawing");

    const touched = await backend.touchDocument("automerge:test-local-doc");
    expect(touched).not.toBeNull();
    expect(touched?.docUrl).toBe("automerge:test-local-doc");

    const listed = await backend.listDocuments();
    expect(listed.length).toBe(1);
    expect(listed[0]?.docUrl).toBe("automerge:test-local-doc");

    await backend.setCurrentDocument("automerge:test-local-doc");
    expect(await backend.getCurrentDocument()).toBe("automerge:test-local-doc");

    const blob = new Blob(["thumbnail-bytes"], { type: "image/png" });
    await backend.saveThumbnail("automerge:test-local-doc", blob);
    const restoredThumbnail = await backend.getThumbnail(
      "automerge:test-local-doc",
    );
    expect(restoredThumbnail).not.toBeNull();
    expect(restoredThumbnail?.type).toBe("image/png");

    await backend.deleteDocument("automerge:test-local-doc");
    expect(await backend.getDocument("automerge:test-local-doc")).toBeNull();
    expect(await backend.getCurrentDocument()).toBeNull();
  });

  test("local backend stores collaboration metadata and maps current doc from collab url", async () => {
    const currentDocStorageKey = `kids-draw-doc-url-test-${Math.random()}`;
    const backend = createLocalDocumentBackend({
      currentDocStorageKey,
      databaseName: `kids-draw-documents-test-${Math.random()}`,
    });

    const created = await backend.createDocument({
      docUrl: "automerge:local-2",
      collaborative: true,
      collabDocUrl: "automerge:collab-2",
      joinSecret: "join-secret-2",
      accessToken: "owner-token-2",
      accessTokenScope: "owner",
      mode: "normal",
    });
    expect(created.collaborative).toBeTrue();
    expect(created.collabDocUrl).toBe("automerge:collab-2");
    expect(created.joinSecret).toBe("join-secret-2");
    expect(created.accessToken).toBe("owner-token-2");
    expect(created.accessTokenScope).toBe("owner");

    await backend.setCurrentDocument("automerge:collab-2");
    expect(await backend.getCurrentDocument()).toBe("automerge:local-2");

    await backend.createDocument({
      docUrl: "automerge:local-2",
      collaborative: false,
      mode: "normal",
    });
    const updated = await backend.getDocument("automerge:local-2");
    expect(updated?.collaborative).toBeFalse();
    expect(updated?.collabDocUrl).toBeUndefined();
    expect(updated?.joinSecret).toBeUndefined();
    expect(updated?.accessToken).toBeUndefined();
    expect(updated?.accessTokenScope).toBeUndefined();
  });

  test("local backend suppresses raw collaborative duplicates when a catalog entry exists", async () => {
    const backend = createLocalDocumentBackend({
      currentDocStorageKey: `kids-draw-doc-url-test-${Math.random()}`,
      databaseName: `kids-draw-documents-test-${Math.random()}`,
    });

    await backend.createDocument({
      docUrl: "catalog-collab:doc-1",
      collaborative: true,
      collabDocUrl: "automerge:doc-1",
      accessToken: "owner-token",
      accessTokenScope: "owner",
      mode: "normal",
    });
    await backend.createDocument({
      docUrl: "automerge:doc-1",
      mode: "normal",
    });

    const listed = await backend.listDocuments();
    expect(listed.map((document) => document.docUrl)).toEqual([
      "catalog-collab:doc-1",
    ]);
  });

  test("local backend reopens after the indexeddb connection is closed by deleteDatabase", async () => {
    Object.assign(globalThis, { indexedDB: fakeIndexedDB });
    const databaseName = `kids-draw-documents-test-${Math.random()}`;
    const backend = createLocalDocumentBackend({
      currentDocStorageKey: `kids-draw-doc-url-test-${Math.random()}`,
      databaseName,
    });

    await backend.createDocument({
      docUrl: "automerge:before-delete",
      title: "Before delete",
    });

    await deleteDatabase(databaseName);

    const recreated = await backend.createDocument({
      docUrl: "automerge:after-delete",
      title: "After delete",
    });

    expect(recreated.docUrl).toBe("automerge:after-delete");
    expect(await backend.getDocument("automerge:after-delete")).not.toBeNull();
    const listed = await backend.listDocuments();
    expect(listed.map((document) => document.docUrl)).toEqual([
      "automerge:after-delete",
    ]);
  });
});
