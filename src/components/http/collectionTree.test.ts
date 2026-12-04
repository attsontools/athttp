import { describe, it, expect } from 'vitest';
import { buildCollectionTreeView } from './collectionTree';
import { makeEmptySpec, type HttpCollectionFolder, type HttpCollectionRequest } from './types';

function folder(id: string, parentId: string | null): HttpCollectionFolder {
  return { id, collectionId: 'c1', parentId, name: id, orderIndex: 0, updatedAt: 0 };
}

function request(id: string, folderId: string | null): HttpCollectionRequest {
  return {
    id,
    collectionId: 'c1',
    folderId,
    name: id,
    method: 'GET',
    spec: makeEmptySpec(),
    orderIndex: 0,
    updatedAt: 0
  };
}

describe('buildCollectionTreeView', () => {
  it('builds visible nested folders, root requests, and subtree counts together', () => {
    const platform = folder('platform', null);
    const source = folder('source', 'platform');
    const empty = folder('empty', null);
    const rootRequest = request('root-request', null);
    const platformRequest = request('platform-request', 'platform');
    const sourceRequest = request('source-request', 'source');

    const view = buildCollectionTreeView(
      [platform, source, empty],
      [rootRequest, platformRequest, sourceRequest]
    );

    expect(view.rootRequests.get('c1')).toEqual([rootRequest]);
    expect(view.rootFolders.get('c1')).toEqual([
      {
        folder: platform,
        requests: [platformRequest],
        children: [
          {
            folder: source,
            requests: [sourceRequest],
            children: [],
            requestCount: 1
          }
        ],
        requestCount: 2
      }
    ]);
  });

  it('keeps collections isolated when folder ids overlap and preserves request order', () => {
    const firstFolder = folder('shared', null);
    const secondFolder = { ...folder('shared', null), collectionId: 'c2' };
    const first = request('first', 'shared');
    const second = request('second', 'shared');
    const foreign = { ...request('foreign', 'shared'), collectionId: 'c2' };

    const view = buildCollectionTreeView(
      [firstFolder, secondFolder],
      [first, second, foreign]
    );

    expect(view.rootFolders.get('c1')?.[0]).toMatchObject({
      folder: firstFolder,
      requests: [first, second],
      requestCount: 2
    });
    expect(view.rootFolders.get('c2')?.[0]).toMatchObject({
      folder: secondFolder,
      requests: [foreign],
      requestCount: 1
    });
  });

  it('keeps a parent with matching descendants and removes empty sibling branches', () => {
    const parent = folder('parent', null);
    const matchingChild = folder('matching-child', 'parent');
    const emptyChild = folder('empty-child', 'parent');
    const match = request('match', 'matching-child');

    const view = buildCollectionTreeView(
      [parent, matchingChild, emptyChild],
      [match]
    );

    expect(view.rootFolders.get('c1')).toEqual([
      {
        folder: parent,
        requests: [],
        children: [
          {
            folder: matchingChild,
            requests: [match],
            children: [],
            requestCount: 1
          }
        ],
        requestCount: 1
      }
    ]);
  });
});
