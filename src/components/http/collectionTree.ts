import type { HttpCollectionFolder, HttpCollectionRequest } from './types';

export interface CollectionFolderNode {
  folder: HttpCollectionFolder;
  requests: HttpCollectionRequest[];
  children: CollectionFolderNode[];
  requestCount: number;
}

export interface CollectionTreeView {
  rootRequests: Map<string, HttpCollectionRequest[]>;
  rootFolders: Map<string, CollectionFolderNode[]>;
}

type GroupedByFolder<T> = Map<string, Map<string | null, T[]>>;

function appendToGroup<T>(
  groups: GroupedByFolder<T>,
  collectionId: string,
  folderId: string | null,
  item: T
): void {
  let byFolder = groups.get(collectionId);
  if (!byFolder) {
    byFolder = new Map();
    groups.set(collectionId, byFolder);
  }
  const items = byFolder.get(folderId);
  if (items) items.push(item);
  else byFolder.set(folderId, [item]);
}

export function buildCollectionTreeView(
  folders: HttpCollectionFolder[],
  requests: HttpCollectionRequest[]
): CollectionTreeView {
  const foldersByParent: GroupedByFolder<HttpCollectionFolder> = new Map();
  const requestsByFolder: GroupedByFolder<HttpCollectionRequest> = new Map();

  for (const folder of folders) {
    appendToGroup(foldersByParent, folder.collectionId, folder.parentId, folder);
  }
  for (const request of requests) {
    appendToGroup(requestsByFolder, request.collectionId, request.folderId, request);
  }

  const rootRequests = new Map<string, HttpCollectionRequest[]>();
  for (const [collectionId, byFolder] of requestsByFolder) {
    rootRequests.set(collectionId, byFolder.get(null) ?? []);
  }

  const rootFolders = new Map<string, CollectionFolderNode[]>();
  for (const [collectionId, byParent] of foldersByParent) {
    const requestsForCollection = requestsByFolder.get(collectionId);
    const buildNode = (folder: HttpCollectionFolder): CollectionFolderNode | null => {
      const directRequests = requestsForCollection?.get(folder.id) ?? [];
      const children = (byParent.get(folder.id) ?? [])
        .map(buildNode)
        .filter((node): node is CollectionFolderNode => node !== null);
      const requestCount = directRequests.length
        + children.reduce((total, child) => total + child.requestCount, 0);
      if (requestCount === 0) return null;
      return { folder, requests: directRequests, children, requestCount };
    };

    rootFolders.set(
      collectionId,
      (byParent.get(null) ?? [])
        .map(buildNode)
        .filter((node): node is CollectionFolderNode => node !== null)
    );
  }

  return { rootRequests, rootFolders };
}
