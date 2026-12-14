export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  Cursor: { input: string; output: string; }
  Duration: { input: string; output: string; }
  LongString: { input: string; output: string; }
  Upload: { input: any; output: any; }
};

export type AboutServerPayload = {
  buildTime: Scalars['LongString']['output'];
  buildType: Scalars['String']['output'];
  discord: Scalars['String']['output'];
  github: Scalars['String']['output'];
  name: Scalars['String']['output'];
  platformInfo: PlatformInfo;
  /** @deprecated The version includes the revision as the patch number */
  revision: Scalars['String']['output'];
  version: Scalars['String']['output'];
};

export type AboutWebUi = {
  channel: WebUiChannel;
  tag: Scalars['String']['output'];
  updateTimestamp: Scalars['LongString']['output'];
};

export type AddExtensionStoreInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  indexUrl: Scalars['String']['input'];
};

export type AddExtensionStorePayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extensionStore: ExtensionStoreType;
};

export enum AuthMode {
  BasicAuth = 'BASIC_AUTH',
  None = 'NONE',
  SimpleLogin = 'SIMPLE_LOGIN',
  UiLogin = 'UI_LOGIN'
}

export enum BackupRestoreState {
  Failure = 'FAILURE',
  Idle = 'IDLE',
  RestoringCategories = 'RESTORING_CATEGORIES',
  RestoringManga = 'RESTORING_MANGA',
  RestoringMeta = 'RESTORING_META',
  RestoringSettings = 'RESTORING_SETTINGS',
  Success = 'SUCCESS'
}

export type BackupRestoreStatus = {
  mangaProgress: Scalars['Int']['output'];
  state: BackupRestoreState;
  totalManga: Scalars['Int']['output'];
};

export type BindTrackInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  mangaId: Scalars['Int']['input'];
  /** This will only work if the tracker of the track record supports private tracking */
  private?: InputMaybe<Scalars['Boolean']['input']>;
  remoteId: Scalars['LongString']['input'];
  trackerId: Scalars['Int']['input'];
};

export type BindTrackPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecord: TrackRecordType;
};

export type BindTrackRecordInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  mangaId: Scalars['Int']['input'];
  trackRecordId: Scalars['Int']['input'];
};

export type BindTrackRecordPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecord: TrackRecordType;
};

export type BooleanFilterInput = {
  distinctFrom?: InputMaybe<Scalars['Boolean']['input']>;
  distinctFromAll?: InputMaybe<Array<Scalars['Boolean']['input']>>;
  distinctFromAny?: InputMaybe<Array<Scalars['Boolean']['input']>>;
  equalTo?: InputMaybe<Scalars['Boolean']['input']>;
  greaterThan?: InputMaybe<Scalars['Boolean']['input']>;
  greaterThanOrEqualTo?: InputMaybe<Scalars['Boolean']['input']>;
  in?: InputMaybe<Array<Scalars['Boolean']['input']>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<Scalars['Boolean']['input']>;
  lessThanOrEqualTo?: InputMaybe<Scalars['Boolean']['input']>;
  notDistinctFrom?: InputMaybe<Scalars['Boolean']['input']>;
  notEqualTo?: InputMaybe<Scalars['Boolean']['input']>;
  notEqualToAll?: InputMaybe<Array<Scalars['Boolean']['input']>>;
  notEqualToAny?: InputMaybe<Array<Scalars['Boolean']['input']>>;
  notIn?: InputMaybe<Array<Scalars['Boolean']['input']>>;
};

export type CategoryConditionInput = {
  default?: InputMaybe<Scalars['Boolean']['input']>;
  id?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  order?: InputMaybe<Scalars['Int']['input']>;
};

export type CategoryEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: CategoryType;
};

export type CategoryFilterInput = {
  and?: InputMaybe<Array<CategoryFilterInput>>;
  default?: InputMaybe<BooleanFilterInput>;
  id?: InputMaybe<IntFilterInput>;
  name?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<CategoryFilterInput>;
  or?: InputMaybe<Array<CategoryFilterInput>>;
  order?: InputMaybe<IntFilterInput>;
};

export enum CategoryJobStatus {
  Skipped = 'SKIPPED',
  Updating = 'UPDATING'
}

export type CategoryMetaType = MetaType & {
  category: CategoryType;
  categoryId: Scalars['Int']['output'];
  key: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type CategoryMetaTypeInput = {
  categoryId: Scalars['Int']['input'];
  key: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type CategoryNodeList = NodeList & {
  edges: Array<CategoryEdge>;
  nodes: Array<CategoryType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum CategoryOrderBy {
  Id = 'ID',
  Name = 'NAME',
  Order = 'ORDER'
}

export type CategoryOrderInput = {
  by: CategoryOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type CategoryType = {
  default: Scalars['Boolean']['output'];
  id: Scalars['Int']['output'];
  includeInDownload: IncludeOrExclude;
  includeInUpdate: IncludeOrExclude;
  isDefaultCategory: Scalars['Boolean']['output'];
  mangas: MangaNodeList;
  meta: Array<CategoryMetaType>;
  name: Scalars['String']['output'];
  order: Scalars['Int']['output'];
};

export type CategoryUpdateType = {
  category: CategoryType;
  status: CategoryJobStatus;
};

export enum CbzMediaType {
  Compatible = 'COMPATIBLE',
  Legacy = 'LEGACY',
  Modern = 'MODERN'
}

export type ChapterConditionInput = {
  chapterNumber?: InputMaybe<Scalars['Float']['input']>;
  fetchedAt?: InputMaybe<Scalars['LongString']['input']>;
  id?: InputMaybe<Scalars['Int']['input']>;
  isBookmarked?: InputMaybe<Scalars['Boolean']['input']>;
  isDownloaded?: InputMaybe<Scalars['Boolean']['input']>;
  isRead?: InputMaybe<Scalars['Boolean']['input']>;
  lastPageRead?: InputMaybe<Scalars['Int']['input']>;
  lastReadAt?: InputMaybe<Scalars['LongString']['input']>;
  mangaId?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  pageCount?: InputMaybe<Scalars['Int']['input']>;
  realUrl?: InputMaybe<Scalars['String']['input']>;
  scanlator?: InputMaybe<Scalars['String']['input']>;
  sourceOrder?: InputMaybe<Scalars['Int']['input']>;
  uploadDate?: InputMaybe<Scalars['LongString']['input']>;
  url?: InputMaybe<Scalars['String']['input']>;
};

export type ChapterDownloadReorderInput = {
  chapterId: Scalars['Int']['input'];
  to: Scalars['Int']['input'];
};

export type ChapterEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: ChapterType;
};

export type ChapterFilterInput = {
  and?: InputMaybe<Array<ChapterFilterInput>>;
  chapterNumber?: InputMaybe<DoubleFilterInput>;
  fetchedAt?: InputMaybe<LongFilterInput>;
  id?: InputMaybe<IntFilterInput>;
  inLibrary?: InputMaybe<BooleanFilterInput>;
  isBookmarked?: InputMaybe<BooleanFilterInput>;
  isDownloaded?: InputMaybe<BooleanFilterInput>;
  isRead?: InputMaybe<BooleanFilterInput>;
  lastPageRead?: InputMaybe<IntFilterInput>;
  lastReadAt?: InputMaybe<LongFilterInput>;
  mangaId?: InputMaybe<IntFilterInput>;
  name?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<ChapterFilterInput>;
  or?: InputMaybe<Array<ChapterFilterInput>>;
  pageCount?: InputMaybe<IntFilterInput>;
  realUrl?: InputMaybe<StringFilterInput>;
  scanlator?: InputMaybe<StringFilterInput>;
  sourceOrder?: InputMaybe<IntFilterInput>;
  uploadDate?: InputMaybe<LongFilterInput>;
  url?: InputMaybe<StringFilterInput>;
};

export type ChapterMetaType = MetaType & {
  chapter: ChapterType;
  chapterId: Scalars['Int']['output'];
  key: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type ChapterMetaTypeInput = {
  chapterId: Scalars['Int']['input'];
  key: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type ChapterNodeList = NodeList & {
  edges: Array<ChapterEdge>;
  nodes: Array<ChapterType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum ChapterOrderBy {
  ChapterNumber = 'CHAPTER_NUMBER',
  FetchedAt = 'FETCHED_AT',
  Id = 'ID',
  LastReadAt = 'LAST_READ_AT',
  Name = 'NAME',
  SourceOrder = 'SOURCE_ORDER',
  UploadDate = 'UPLOAD_DATE'
}

export type ChapterOrderInput = {
  by: ChapterOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type ChapterType = {
  chapterNumber: Scalars['Float']['output'];
  fetchedAt: Scalars['LongString']['output'];
  id: Scalars['Int']['output'];
  isBookmarked: Scalars['Boolean']['output'];
  isDownloaded: Scalars['Boolean']['output'];
  isRead: Scalars['Boolean']['output'];
  lastPageRead: Scalars['Int']['output'];
  lastReadAt: Scalars['LongString']['output'];
  manga: MangaType;
  mangaId: Scalars['Int']['output'];
  meta: Array<ChapterMetaType>;
  name: Scalars['String']['output'];
  pageCount: Scalars['Int']['output'];
  realUrl: Maybe<Scalars['String']['output']>;
  scanlator: Maybe<Scalars['String']['output']>;
  sourceOrder: Scalars['Int']['output'];
  uploadDate: Scalars['LongString']['output'];
  url: Scalars['String']['output'];
};

export type CheckBoxFilter = {
  default: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
};

export type CheckBoxPreference = {
  currentValue: Maybe<Scalars['Boolean']['output']>;
  default: Scalars['Boolean']['output'];
  enabled: Scalars['Boolean']['output'];
  key: Maybe<Scalars['String']['output']>;
  summary: Maybe<Scalars['String']['output']>;
  title: Maybe<Scalars['String']['output']>;
  visible: Scalars['Boolean']['output'];
};

export type CheckForServerUpdatesPayload = {
  channel: Scalars['String']['output'];
  tag: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type ClearCachedImagesInput = {
  cachedPages?: InputMaybe<Scalars['Boolean']['input']>;
  cachedThumbnails?: InputMaybe<Scalars['Boolean']['input']>;
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  downloadedThumbnails?: InputMaybe<Scalars['Boolean']['input']>;
};

export type ClearCachedImagesPayload = {
  cachedPages: Maybe<Scalars['Boolean']['output']>;
  cachedThumbnails: Maybe<Scalars['Boolean']['output']>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadedThumbnails: Maybe<Scalars['Boolean']['output']>;
};

export type ClearCookiesAndCacheInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type ClearCookiesAndCachePayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type ClearDownloaderInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type ClearDownloaderPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type ConnectKoSyncAccountInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  password: Scalars['String']['input'];
  serverAddress: Scalars['String']['input'];
  username: Scalars['String']['input'];
};

export enum ContentWarning {
  Mixed = 'MIXED',
  Nsfw = 'NSFW',
  Safe = 'SAFE'
}

export type ContentWarningFilterInput = {
  distinctFrom?: InputMaybe<ContentWarning>;
  distinctFromAll?: InputMaybe<Array<ContentWarning>>;
  distinctFromAny?: InputMaybe<Array<ContentWarning>>;
  equalTo?: InputMaybe<ContentWarning>;
  greaterThan?: InputMaybe<ContentWarning>;
  greaterThanOrEqualTo?: InputMaybe<ContentWarning>;
  in?: InputMaybe<Array<ContentWarning>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<ContentWarning>;
  lessThanOrEqualTo?: InputMaybe<ContentWarning>;
  notDistinctFrom?: InputMaybe<ContentWarning>;
  notEqualTo?: InputMaybe<ContentWarning>;
  notEqualToAll?: InputMaybe<Array<ContentWarning>>;
  notEqualToAny?: InputMaybe<Array<ContentWarning>>;
  notIn?: InputMaybe<Array<ContentWarning>>;
};

export type CreateBackupInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  flags?: InputMaybe<PartialBackupFlagsInput>;
};

export type CreateBackupPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  url: Scalars['String']['output'];
};

export type CreateCategoryInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  default?: InputMaybe<Scalars['Boolean']['input']>;
  includeInDownload?: InputMaybe<IncludeOrExclude>;
  includeInUpdate?: InputMaybe<IncludeOrExclude>;
  name: Scalars['String']['input'];
  order?: InputMaybe<Scalars['Int']['input']>;
};

export type CreateCategoryPayload = {
  category: CategoryType;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export enum DatabaseType {
  H2 = 'H2',
  Postgresql = 'POSTGRESQL'
}

export type DeleteCategoryInput = {
  categoryId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type DeleteCategoryMetaInput = {
  categoryId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
};

export type DeleteCategoryMetaPayload = {
  category: CategoryType;
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: Maybe<CategoryMetaType>;
};

export type DeleteCategoryMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<DeleteCategoryMetasItemInput>;
};

export type DeleteCategoryMetasItemInput = {
  categoryIds: Array<Scalars['Int']['input']>;
  keys?: InputMaybe<Array<Scalars['String']['input']>>;
  prefixes?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type DeleteCategoryMetasPayload = {
  categories: Array<CategoryType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<CategoryMetaType>;
};

export type DeleteCategoryPayload = {
  category: Maybe<CategoryType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  mangas: Array<MangaType>;
};

export type DeleteChapterMetaInput = {
  chapterId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
};

export type DeleteChapterMetaPayload = {
  chapter: ChapterType;
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: Maybe<ChapterMetaType>;
};

export type DeleteChapterMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<DeleteChapterMetasItemInput>;
};

export type DeleteChapterMetasItemInput = {
  chapterIds: Array<Scalars['Int']['input']>;
  keys?: InputMaybe<Array<Scalars['String']['input']>>;
  prefixes?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type DeleteChapterMetasPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<ChapterMetaType>;
};

export type DeleteDownloadedChapterInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
};

export type DeleteDownloadedChapterPayload = {
  chapters: ChapterType;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type DeleteDownloadedChaptersInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
};

export type DeleteDownloadedChaptersPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type DeleteGlobalMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
};

export type DeleteGlobalMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: Maybe<GlobalMetaType>;
};

export type DeleteGlobalMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  keys?: InputMaybe<Array<Scalars['String']['input']>>;
  prefixes?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type DeleteGlobalMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<GlobalMetaType>;
};

export type DeleteMangaMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  mangaId: Scalars['Int']['input'];
};

export type DeleteMangaMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  manga: MangaType;
  meta: Maybe<MangaMetaType>;
};

export type DeleteMangaMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<DeleteMangaMetasItemInput>;
};

export type DeleteMangaMetasItemInput = {
  keys?: InputMaybe<Array<Scalars['String']['input']>>;
  mangaIds: Array<Scalars['Int']['input']>;
  prefixes?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type DeleteMangaMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  mangas: Array<MangaType>;
  metas: Array<MangaMetaType>;
};

export type DeleteSourceMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  key: Scalars['String']['input'];
  sourceId: Scalars['LongString']['input'];
};

export type DeleteSourceMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: Maybe<SourceMetaType>;
  source: Maybe<SourceType>;
};

export type DeleteSourceMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<DeleteSourceMetasItemInput>;
};

export type DeleteSourceMetasItemInput = {
  keys?: InputMaybe<Array<Scalars['String']['input']>>;
  prefixes?: InputMaybe<Array<Scalars['String']['input']>>;
  sourceIds: Array<Scalars['LongString']['input']>;
};

export type DeleteSourceMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<SourceMetaType>;
  sources: Array<SourceType>;
};

export type DequeueChapterDownloadInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
};

export type DequeueChapterDownloadPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type DequeueChapterDownloadsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
};

export type DequeueChapterDownloadsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type DoubleFilterInput = {
  distinctFrom?: InputMaybe<Scalars['Float']['input']>;
  distinctFromAll?: InputMaybe<Array<Scalars['Float']['input']>>;
  distinctFromAny?: InputMaybe<Array<Scalars['Float']['input']>>;
  equalTo?: InputMaybe<Scalars['Float']['input']>;
  greaterThan?: InputMaybe<Scalars['Float']['input']>;
  greaterThanOrEqualTo?: InputMaybe<Scalars['Float']['input']>;
  in?: InputMaybe<Array<Scalars['Float']['input']>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<Scalars['Float']['input']>;
  lessThanOrEqualTo?: InputMaybe<Scalars['Float']['input']>;
  notDistinctFrom?: InputMaybe<Scalars['Float']['input']>;
  notEqualTo?: InputMaybe<Scalars['Float']['input']>;
  notEqualToAll?: InputMaybe<Array<Scalars['Float']['input']>>;
  notEqualToAny?: InputMaybe<Array<Scalars['Float']['input']>>;
  notIn?: InputMaybe<Array<Scalars['Float']['input']>>;
};

export type DownloadChangedInput = {
  /** Sets a max number of updates that can be contained in a download update message.Everything above this limit will be omitted and the "downloadStatus" should be re-fetched via the corresponding query. Due to the graphql subscription execution strategy not supporting batching for data loaders, the data loaders run into the n+1 problem, which can cause the server to get unresponsive until the status update has been handled. This is an issue e.g. when mass en- or dequeuing downloads. */
  maxUpdates?: InputMaybe<Scalars['Int']['input']>;
};

export type DownloadEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: DownloadType;
};

export type DownloadNodeList = NodeList & {
  edges: Array<DownloadEdge>;
  nodes: Array<DownloadType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum DownloadState {
  Downloading = 'DOWNLOADING',
  Error = 'ERROR',
  Finished = 'FINISHED',
  Queued = 'QUEUED'
}

export type DownloadStatus = {
  queue: Array<DownloadType>;
  state: DownloaderState;
};

export type DownloadType = {
  chapter: ChapterType;
  manga: MangaType;
  position: Scalars['Int']['output'];
  progress: Scalars['Float']['output'];
  state: DownloadState;
  tries: Scalars['Int']['output'];
};

export type DownloadUpdate = {
  download: DownloadType;
  type: DownloadUpdateType;
};

export enum DownloadUpdateType {
  Dequeued = 'DEQUEUED',
  Error = 'ERROR',
  Finished = 'FINISHED',
  Paused = 'PAUSED',
  Position = 'POSITION',
  Progress = 'PROGRESS',
  Queued = 'QUEUED',
  Stopped = 'STOPPED'
}

export type DownloadUpdates = {
  /** The current download queue at the time of sending initial message. Is null for all following messages */
  initial: Maybe<Array<DownloadType>>;
  /** Indicates whether updates have been omitted based on the "maxUpdates" subscription variable. In case updates have been omitted, the "downloadStatus" query should be re-fetched. */
  omittedUpdates: Scalars['Boolean']['output'];
  state: DownloaderState;
  updates: Array<DownloadUpdate>;
};

export enum DownloaderState {
  Started = 'STARTED',
  Stopped = 'STOPPED'
}

export type Edge = {
  /** A cursor for use in pagination. */
  cursor: Scalars['Cursor']['output'];
  /** The [T] at the end of the edge. */
  node: Node;
};

export type EditTextPreference = {
  currentValue: Maybe<Scalars['String']['output']>;
  default: Maybe<Scalars['String']['output']>;
  dialogMessage: Maybe<Scalars['String']['output']>;
  dialogTitle: Maybe<Scalars['String']['output']>;
  enabled: Scalars['Boolean']['output'];
  key: Maybe<Scalars['String']['output']>;
  summary: Maybe<Scalars['String']['output']>;
  text: Maybe<Scalars['String']['output']>;
  title: Maybe<Scalars['String']['output']>;
  visible: Scalars['Boolean']['output'];
};

export type EnqueueChapterDownloadInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
};

export type EnqueueChapterDownloadPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type EnqueueChapterDownloadsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
};

export type EnqueueChapterDownloadsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type ExtensionConditionInput = {
  apkName?: InputMaybe<Scalars['String']['input']>;
  apkUrl?: InputMaybe<Scalars['String']['input']>;
  contentWarning?: InputMaybe<ContentWarning>;
  extensionLib?: InputMaybe<Scalars['String']['input']>;
  hasUpdate?: InputMaybe<Scalars['Boolean']['input']>;
  iconUrl?: InputMaybe<Scalars['String']['input']>;
  isInstalled?: InputMaybe<Scalars['Boolean']['input']>;
  isObsolete?: InputMaybe<Scalars['Boolean']['input']>;
  jarUrl?: InputMaybe<Scalars['String']['input']>;
  lang?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  pkgName?: InputMaybe<Scalars['String']['input']>;
  storeIndexUrl?: InputMaybe<Scalars['String']['input']>;
  versionCode?: InputMaybe<Scalars['Int']['input']>;
  versionCodeLong?: InputMaybe<Scalars['LongString']['input']>;
  versionName?: InputMaybe<Scalars['String']['input']>;
};

export type ExtensionEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: ExtensionType;
};

export type ExtensionFilterInput = {
  and?: InputMaybe<Array<ExtensionFilterInput>>;
  apkName?: InputMaybe<StringFilterInput>;
  apkUrl?: InputMaybe<StringFilterInput>;
  contentWarning?: InputMaybe<ContentWarningFilterInput>;
  extensionLib?: InputMaybe<StringFilterInput>;
  hasUpdate?: InputMaybe<BooleanFilterInput>;
  iconUrl?: InputMaybe<StringFilterInput>;
  isInstalled?: InputMaybe<BooleanFilterInput>;
  isObsolete?: InputMaybe<BooleanFilterInput>;
  jarUrl?: InputMaybe<StringFilterInput>;
  lang?: InputMaybe<StringFilterInput>;
  name?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<ExtensionFilterInput>;
  or?: InputMaybe<Array<ExtensionFilterInput>>;
  pkgName?: InputMaybe<StringFilterInput>;
  storeIndexUrl?: InputMaybe<StringFilterInput>;
  versionCodeLong?: InputMaybe<LongFilterInput>;
  versionName?: InputMaybe<StringFilterInput>;
};

export type ExtensionNodeList = NodeList & {
  edges: Array<ExtensionEdge>;
  nodes: Array<ExtensionType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum ExtensionOrderBy {
  /** @deprecated  */
  ApkName = 'APK_NAME',
  Name = 'NAME',
  PkgName = 'PKG_NAME'
}

export type ExtensionOrderInput = {
  by: ExtensionOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type ExtensionStoreConditionInput = {
  id?: InputMaybe<Scalars['Int']['input']>;
  indexUrl?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type ExtensionStoreEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: ExtensionStoreType;
};

export type ExtensionStoreFilterInput = {
  and?: InputMaybe<Array<ExtensionStoreFilterInput>>;
  indexUrl?: InputMaybe<StringFilterInput>;
  name?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<ExtensionStoreFilterInput>;
  or?: InputMaybe<Array<ExtensionStoreFilterInput>>;
};

export type ExtensionStoreNodeList = NodeList & {
  edges: Array<ExtensionStoreEdge>;
  nodes: Array<ExtensionStoreType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum ExtensionStoreOrderBy {
  IndexUrl = 'INDEX_URL',
  Name = 'NAME'
}

export type ExtensionStoreOrderInput = {
  by: ExtensionStoreOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type ExtensionStoreType = {
  badgeLabel: Scalars['String']['output'];
  contactDiscord: Maybe<Scalars['String']['output']>;
  contactWebsite: Scalars['String']['output'];
  extensionListUrl: Maybe<Scalars['String']['output']>;
  extensions: ExtensionNodeList;
  indexUrl: Scalars['String']['output'];
  isLegacy: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  signingKey: Scalars['String']['output'];
};

export type ExtensionType = {
  /** This will be nullable in the future */
  apkName: Maybe<Scalars['String']['output']>;
  apkUrl: Maybe<Scalars['String']['output']>;
  contentWarning: ContentWarning;
  extensionLib: Maybe<Scalars['String']['output']>;
  extensionStore: Maybe<ExtensionStoreType>;
  hasUpdate: Scalars['Boolean']['output'];
  iconUrl: Scalars['String']['output'];
  isInstalled: Scalars['Boolean']['output'];
  /** @deprecated Removed in extension api v1.6, replace with contentWarning */
  isNsfw: Scalars['Boolean']['output'];
  isObsolete: Scalars['Boolean']['output'];
  jarUrl: Maybe<Scalars['String']['output']>;
  lang: Scalars['String']['output'];
  name: Scalars['String']['output'];
  pkgName: Scalars['String']['output'];
  /** @deprecated Removed in extension api v1.6, replace with storeIndexUrl */
  repo: Maybe<Scalars['String']['output']>;
  source: SourceNodeList;
  storeIndexUrl: Maybe<Scalars['String']['output']>;
  /** @deprecated Type was changed to Long, will be switched back to this variable name in the future., replace with versionCodeLong */
  versionCode: Scalars['Int']['output'];
  versionCodeLong: Scalars['LongString']['output'];
  versionName: Scalars['String']['output'];
};

export type FetchChapterPagesInput = {
  chapterId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  format?: InputMaybe<Scalars['String']['input']>;
};

export type FetchChapterPagesPayload = {
  chapter: ChapterType;
  clientMutationId: Maybe<Scalars['String']['output']>;
  pages: Array<Scalars['String']['output']>;
  syncConflict: Maybe<SyncConflictInfoType>;
};

export type FetchChaptersInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  mangaId: Scalars['Int']['input'];
};

export type FetchChaptersPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type FetchExtensionsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type FetchExtensionsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extensionStores: Array<ExtensionStoreType>;
  extensions: Array<ExtensionType>;
};

export type FetchMangaAndChaptersInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  fetchChapters: Scalars['Boolean']['input'];
  fetchManga: Scalars['Boolean']['input'];
  id: Scalars['Int']['input'];
};

export type FetchMangaAndChaptersPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  manga: MangaType;
};

export type FetchMangaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
};

export type FetchMangaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  manga: MangaType;
};

export type FetchSourceMangaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  filters?: InputMaybe<Array<FilterChangeInput>>;
  page: Scalars['Int']['input'];
  query?: InputMaybe<Scalars['String']['input']>;
  source: Scalars['LongString']['input'];
  type: FetchSourceMangaType;
};

export type FetchSourceMangaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  mangas: Array<MangaType>;
};

export enum FetchSourceMangaType {
  Latest = 'LATEST',
  Popular = 'POPULAR',
  Search = 'SEARCH'
}

export type FetchTrackInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  recordId: Scalars['Int']['input'];
};

export type FetchTrackPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecord: TrackRecordType;
};

export type Filter = CheckBoxFilter | GroupFilter | HeaderFilter | SelectFilter | SeparatorFilter | SortFilter | TextFilter | TriStateFilter;

export type FilterChangeInput = {
  checkBoxState?: InputMaybe<Scalars['Boolean']['input']>;
  groupChange?: InputMaybe<FilterChangeInput>;
  position: Scalars['Int']['input'];
  selectState?: InputMaybe<Scalars['Int']['input']>;
  sortState?: InputMaybe<SortSelectionInput>;
  textState?: InputMaybe<Scalars['String']['input']>;
  triState?: InputMaybe<TriState>;
};

export type GlobalMetaNodeList = NodeList & {
  edges: Array<MetaEdge>;
  nodes: Array<GlobalMetaType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export type GlobalMetaType = MetaType & {
  key: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type GlobalMetaTypeInput = {
  key: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type GroupFilter = {
  filters: Array<Filter>;
  name: Scalars['String']['output'];
};

export type HeaderFilter = {
  name: Scalars['String']['output'];
};

export enum IncludeOrExclude {
  Exclude = 'EXCLUDE',
  Include = 'INCLUDE',
  Unset = 'UNSET'
}

export type InstallExternalExtensionInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  extensionFile: Scalars['Upload']['input'];
};

export type InstallExternalExtensionPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extension: ExtensionType;
};

export type IntFilterInput = {
  distinctFrom?: InputMaybe<Scalars['Int']['input']>;
  distinctFromAll?: InputMaybe<Array<Scalars['Int']['input']>>;
  distinctFromAny?: InputMaybe<Array<Scalars['Int']['input']>>;
  equalTo?: InputMaybe<Scalars['Int']['input']>;
  greaterThan?: InputMaybe<Scalars['Int']['input']>;
  greaterThanOrEqualTo?: InputMaybe<Scalars['Int']['input']>;
  in?: InputMaybe<Array<Scalars['Int']['input']>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<Scalars['Int']['input']>;
  lessThanOrEqualTo?: InputMaybe<Scalars['Int']['input']>;
  notDistinctFrom?: InputMaybe<Scalars['Int']['input']>;
  notEqualTo?: InputMaybe<Scalars['Int']['input']>;
  notEqualToAll?: InputMaybe<Array<Scalars['Int']['input']>>;
  notEqualToAny?: InputMaybe<Array<Scalars['Int']['input']>>;
  notIn?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type JvmInfo = {
  javaVersion: Scalars['String']['output'];
  vmName: Scalars['String']['output'];
  vmVendor: Scalars['String']['output'];
  vmVersion: Scalars['String']['output'];
};

export type KoSyncConnectPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  message: Maybe<Scalars['String']['output']>;
  status: KoSyncStatusPayload;
};

export type KoSyncStatusPayload = {
  isLoggedIn: Scalars['Boolean']['output'];
  serverAddress: Maybe<Scalars['String']['output']>;
  username: Maybe<Scalars['String']['output']>;
};

export enum KoreaderSyncChecksumMethod {
  Binary = 'BINARY',
  Filename = 'FILENAME'
}

export enum KoreaderSyncConflictStrategy {
  Disabled = 'DISABLED',
  KeepLocal = 'KEEP_LOCAL',
  KeepRemote = 'KEEP_REMOTE',
  Prompt = 'PROMPT'
}

export enum KoreaderSyncLegacyStrategy {
  Disabled = 'DISABLED',
  Prompt = 'PROMPT',
  Receive = 'RECEIVE',
  Send = 'SEND',
  Silent = 'SILENT'
}

export type LastUpdateTimestampPayload = {
  timestamp: Scalars['LongString']['output'];
};

export type LibraryUpdateStatus = {
  categoryUpdates: Array<CategoryUpdateType>;
  jobsInfo: UpdaterJobsInfoType;
  mangaUpdates: Array<MangaUpdateType>;
};

export type LibraryUpdateStatusChangedInput = {
  /** Sets a max number of updates that can be contained in a updater update message.Everything above this limit will be omitted and the "updateStatus" should be re-fetched via the corresponding query. Due to the graphql subscription execution strategy not supporting batching for data loaders, the data loaders run into the n+1 problem, which can cause the server to get unresponsive until the status update has been handled. This is an issue e.g. when starting an update. */
  maxUpdates?: InputMaybe<Scalars['Int']['input']>;
};

export type ListPreference = {
  currentValue: Maybe<Scalars['String']['output']>;
  default: Maybe<Scalars['String']['output']>;
  enabled: Scalars['Boolean']['output'];
  entries: Array<Scalars['String']['output']>;
  entryValues: Array<Scalars['String']['output']>;
  key: Maybe<Scalars['String']['output']>;
  summary: Maybe<Scalars['String']['output']>;
  title: Maybe<Scalars['String']['output']>;
  visible: Scalars['Boolean']['output'];
};

export type LoginInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  password: Scalars['String']['input'];
  username: Scalars['String']['input'];
};

export type LoginPayload = {
  accessToken: Scalars['String']['output'];
  clientMutationId: Maybe<Scalars['String']['output']>;
  refreshToken: Scalars['String']['output'];
};

export type LoginTrackerCredentialsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  password: Scalars['String']['input'];
  trackerId: Scalars['Int']['input'];
  username: Scalars['String']['input'];
};

export type LoginTrackerCredentialsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  isLoggedIn: Scalars['Boolean']['output'];
  tracker: TrackerType;
};

export type LoginTrackerOAuthInput = {
  callbackUrl: Scalars['String']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  trackerId: Scalars['Int']['input'];
};

export type LoginTrackerOAuthPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  isLoggedIn: Scalars['Boolean']['output'];
  tracker: TrackerType;
};

export type LogoutKoSyncAccountInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type LogoutKoSyncAccountPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  status: KoSyncStatusPayload;
};

export type LogoutTrackerInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  trackerId: Scalars['Int']['input'];
};

export type LogoutTrackerPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  isLoggedIn: Scalars['Boolean']['output'];
  tracker: TrackerType;
};

export type LongFilterInput = {
  distinctFrom?: InputMaybe<Scalars['LongString']['input']>;
  distinctFromAll?: InputMaybe<Array<Scalars['LongString']['input']>>;
  distinctFromAny?: InputMaybe<Array<Scalars['LongString']['input']>>;
  equalTo?: InputMaybe<Scalars['LongString']['input']>;
  greaterThan?: InputMaybe<Scalars['LongString']['input']>;
  greaterThanOrEqualTo?: InputMaybe<Scalars['LongString']['input']>;
  in?: InputMaybe<Array<Scalars['LongString']['input']>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<Scalars['LongString']['input']>;
  lessThanOrEqualTo?: InputMaybe<Scalars['LongString']['input']>;
  notDistinctFrom?: InputMaybe<Scalars['LongString']['input']>;
  notEqualTo?: InputMaybe<Scalars['LongString']['input']>;
  notEqualToAll?: InputMaybe<Array<Scalars['LongString']['input']>>;
  notEqualToAny?: InputMaybe<Array<Scalars['LongString']['input']>>;
  notIn?: InputMaybe<Array<Scalars['LongString']['input']>>;
};

export type MangaConditionInput = {
  artist?: InputMaybe<Scalars['String']['input']>;
  author?: InputMaybe<Scalars['String']['input']>;
  categoryIds?: InputMaybe<Array<Scalars['Int']['input']>>;
  chaptersLastFetchedAt?: InputMaybe<Scalars['LongString']['input']>;
  description?: InputMaybe<Scalars['String']['input']>;
  genre?: InputMaybe<Array<Scalars['String']['input']>>;
  id?: InputMaybe<Scalars['Int']['input']>;
  inLibrary?: InputMaybe<Scalars['Boolean']['input']>;
  inLibraryAt?: InputMaybe<Scalars['LongString']['input']>;
  initialized?: InputMaybe<Scalars['Boolean']['input']>;
  lastFetchedAt?: InputMaybe<Scalars['LongString']['input']>;
  realUrl?: InputMaybe<Scalars['String']['input']>;
  sourceId?: InputMaybe<Scalars['LongString']['input']>;
  status?: InputMaybe<MangaStatus>;
  thumbnailUrl?: InputMaybe<Scalars['String']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
  url?: InputMaybe<Scalars['String']['input']>;
};

export type MangaEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: MangaType;
};

export type MangaFilterInput = {
  and?: InputMaybe<Array<MangaFilterInput>>;
  artist?: InputMaybe<StringFilterInput>;
  author?: InputMaybe<StringFilterInput>;
  categoryId?: InputMaybe<IntFilterInput>;
  chaptersLastFetchedAt?: InputMaybe<LongFilterInput>;
  description?: InputMaybe<StringFilterInput>;
  genre?: InputMaybe<StringFilterInput>;
  id?: InputMaybe<IntFilterInput>;
  inLibrary?: InputMaybe<BooleanFilterInput>;
  inLibraryAt?: InputMaybe<LongFilterInput>;
  initialized?: InputMaybe<BooleanFilterInput>;
  lastFetchedAt?: InputMaybe<LongFilterInput>;
  not?: InputMaybe<MangaFilterInput>;
  or?: InputMaybe<Array<MangaFilterInput>>;
  realUrl?: InputMaybe<StringFilterInput>;
  sourceId?: InputMaybe<LongFilterInput>;
  status?: InputMaybe<MangaStatusFilterInput>;
  thumbnailUrl?: InputMaybe<StringFilterInput>;
  title?: InputMaybe<StringFilterInput>;
  url?: InputMaybe<StringFilterInput>;
};

export enum MangaJobStatus {
  Complete = 'COMPLETE',
  Failed = 'FAILED',
  Pending = 'PENDING',
  Running = 'RUNNING',
  Skipped = 'SKIPPED'
}

export type MangaMetaType = MetaType & {
  key: Scalars['String']['output'];
  manga: MangaType;
  mangaId: Scalars['Int']['output'];
  value: Scalars['String']['output'];
};

export type MangaMetaTypeInput = {
  key: Scalars['String']['input'];
  mangaId: Scalars['Int']['input'];
  value: Scalars['String']['input'];
};

export type MangaNodeList = NodeList & {
  edges: Array<MangaEdge>;
  nodes: Array<MangaType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum MangaOrderBy {
  Id = 'ID',
  InLibraryAt = 'IN_LIBRARY_AT',
  LastFetchedAt = 'LAST_FETCHED_AT',
  Title = 'TITLE'
}

export type MangaOrderInput = {
  by: MangaOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export enum MangaStatus {
  Cancelled = 'CANCELLED',
  Completed = 'COMPLETED',
  Licensed = 'LICENSED',
  Ongoing = 'ONGOING',
  OnHiatus = 'ON_HIATUS',
  PublishingFinished = 'PUBLISHING_FINISHED',
  Unknown = 'UNKNOWN'
}

export type MangaStatusFilterInput = {
  distinctFrom?: InputMaybe<MangaStatus>;
  distinctFromAll?: InputMaybe<Array<MangaStatus>>;
  distinctFromAny?: InputMaybe<Array<MangaStatus>>;
  equalTo?: InputMaybe<MangaStatus>;
  greaterThan?: InputMaybe<MangaStatus>;
  greaterThanOrEqualTo?: InputMaybe<MangaStatus>;
  in?: InputMaybe<Array<MangaStatus>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<MangaStatus>;
  lessThanOrEqualTo?: InputMaybe<MangaStatus>;
  notDistinctFrom?: InputMaybe<MangaStatus>;
  notEqualTo?: InputMaybe<MangaStatus>;
  notEqualToAll?: InputMaybe<Array<MangaStatus>>;
  notEqualToAny?: InputMaybe<Array<MangaStatus>>;
  notIn?: InputMaybe<Array<MangaStatus>>;
};

export type MangaType = {
  age: Maybe<Scalars['LongString']['output']>;
  artist: Maybe<Scalars['String']['output']>;
  author: Maybe<Scalars['String']['output']>;
  bookmarkCount: Scalars['Int']['output'];
  categories: CategoryNodeList;
  chapters: ChapterNodeList;
  chaptersAge: Maybe<Scalars['LongString']['output']>;
  chaptersLastFetchedAt: Maybe<Scalars['LongString']['output']>;
  description: Maybe<Scalars['String']['output']>;
  downloadCount: Scalars['Int']['output'];
  firstUnreadChapter: Maybe<ChapterType>;
  genre: Array<Scalars['String']['output']>;
  hasDuplicateChapters: Scalars['Boolean']['output'];
  highestNumberedChapter: Maybe<ChapterType>;
  id: Scalars['Int']['output'];
  inLibrary: Scalars['Boolean']['output'];
  inLibraryAt: Scalars['LongString']['output'];
  initialized: Scalars['Boolean']['output'];
  lastFetchedAt: Maybe<Scalars['LongString']['output']>;
  lastReadChapter: Maybe<ChapterType>;
  latestFetchedChapter: Maybe<ChapterType>;
  latestReadChapter: Maybe<ChapterType>;
  latestUploadedChapter: Maybe<ChapterType>;
  meta: Array<MangaMetaType>;
  realUrl: Maybe<Scalars['String']['output']>;
  source: Maybe<SourceType>;
  sourceId: Scalars['LongString']['output'];
  status: MangaStatus;
  thumbnailUrl: Maybe<Scalars['String']['output']>;
  thumbnailUrlLastFetched: Maybe<Scalars['LongString']['output']>;
  title: Scalars['String']['output'];
  trackRecords: TrackRecordNodeList;
  unreadCount: Scalars['Int']['output'];
  updateStrategy: UpdateStrategy;
  url: Scalars['String']['output'];
};

export type MangaUpdateType = {
  manga: MangaType;
  status: MangaJobStatus;
};

export type MetaConditionInput = {
  key?: InputMaybe<Scalars['String']['input']>;
  value?: InputMaybe<Scalars['String']['input']>;
};

export type MetaEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: GlobalMetaType;
};

export type MetaFilterInput = {
  and?: InputMaybe<Array<MetaFilterInput>>;
  key?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<MetaFilterInput>;
  or?: InputMaybe<Array<MetaFilterInput>>;
  value?: InputMaybe<StringFilterInput>;
};

export type MetaInput = {
  key: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export enum MetaOrderBy {
  Key = 'KEY',
  Value = 'VALUE'
}

export type MetaOrderInput = {
  by: MetaOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type MetaType = {
  key: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type MultiSelectListPreference = {
  currentValue: Maybe<Array<Scalars['String']['output']>>;
  default: Maybe<Array<Scalars['String']['output']>>;
  dialogMessage: Maybe<Scalars['String']['output']>;
  dialogTitle: Maybe<Scalars['String']['output']>;
  enabled: Scalars['Boolean']['output'];
  entries: Array<Scalars['String']['output']>;
  entryValues: Array<Scalars['String']['output']>;
  key: Maybe<Scalars['String']['output']>;
  summary: Maybe<Scalars['String']['output']>;
  title: Maybe<Scalars['String']['output']>;
  visible: Scalars['Boolean']['output'];
};

export type Mutation = {
  addExtensionStore: Maybe<AddExtensionStorePayload>;
  bindTrack: BindTrackPayload;
  bindTrackRecord: Maybe<BindTrackRecordPayload>;
  clearCachedImages: ClearCachedImagesPayload;
  clearCookiesAndCache: ClearCookiesAndCachePayload;
  clearDownloader: Maybe<ClearDownloaderPayload>;
  connectKoSyncAccount: KoSyncConnectPayload;
  createBackup: CreateBackupPayload;
  createCategory: Maybe<CreateCategoryPayload>;
  deleteCategory: Maybe<DeleteCategoryPayload>;
  deleteCategoryMeta: Maybe<DeleteCategoryMetaPayload>;
  deleteCategoryMetas: Maybe<DeleteCategoryMetasPayload>;
  deleteChapterMeta: Maybe<DeleteChapterMetaPayload>;
  deleteChapterMetas: Maybe<DeleteChapterMetasPayload>;
  deleteDownloadedChapter: Maybe<DeleteDownloadedChapterPayload>;
  deleteDownloadedChapters: Maybe<DeleteDownloadedChaptersPayload>;
  deleteGlobalMeta: Maybe<DeleteGlobalMetaPayload>;
  deleteGlobalMetas: Maybe<DeleteGlobalMetasPayload>;
  deleteMangaMeta: Maybe<DeleteMangaMetaPayload>;
  deleteMangaMetas: Maybe<DeleteMangaMetasPayload>;
  deleteSourceMeta: Maybe<DeleteSourceMetaPayload>;
  deleteSourceMetas: Maybe<DeleteSourceMetasPayload>;
  dequeueChapterDownload: Maybe<DequeueChapterDownloadPayload>;
  dequeueChapterDownloads: Maybe<DequeueChapterDownloadsPayload>;
  enqueueChapterDownload: Maybe<EnqueueChapterDownloadPayload>;
  enqueueChapterDownloads: Maybe<EnqueueChapterDownloadsPayload>;
  fetchChapterPages: Maybe<FetchChapterPagesPayload>;
  /** @deprecated Deprecated in Tachiyomix 1.6, replace with fetchMangaAndChapters */
  fetchChapters: Maybe<FetchChaptersPayload>;
  fetchExtensions: Maybe<FetchExtensionsPayload>;
  /** @deprecated Deprecated in Tachiyomix 1.6, replace with fetchMangaAndChapters */
  fetchManga: Maybe<FetchMangaPayload>;
  fetchMangaAndChapters: Maybe<FetchMangaAndChaptersPayload>;
  fetchSourceManga: Maybe<FetchSourceMangaPayload>;
  fetchTrack: FetchTrackPayload;
  installExternalExtension: Maybe<InstallExternalExtensionPayload>;
  login: LoginPayload;
  loginTrackerCredentials: LoginTrackerCredentialsPayload;
  loginTrackerOAuth: LoginTrackerOAuthPayload;
  logoutKoSyncAccount: LogoutKoSyncAccountPayload;
  logoutTracker: LogoutTrackerPayload;
  pullKoSyncProgress: Maybe<PullKoSyncProgressPayload>;
  pushKoSyncProgress: Maybe<PushKoSyncProgressPayload>;
  refreshToken: RefreshTokenPayload;
  removeExtensionStore: Maybe<RemoveExtensionStorePayload>;
  reorderChapterDownload: Maybe<ReorderChapterDownloadPayload>;
  reorderChapterDownloads: Maybe<ReorderChapterDownloadPayload>;
  resetSettings: ResetSettingsPayload;
  resetWebUIUpdateStatus: Maybe<WebUiUpdateStatus>;
  restoreBackup: RestoreBackupPayload;
  setCategoryMeta: Maybe<SetCategoryMetaPayload>;
  setCategoryMetas: Maybe<SetCategoryMetasPayload>;
  setChapterMeta: Maybe<SetChapterMetaPayload>;
  setChapterMetas: Maybe<SetChapterMetasPayload>;
  setGlobalMeta: Maybe<SetGlobalMetaPayload>;
  setGlobalMetas: Maybe<SetGlobalMetasPayload>;
  setMangaMeta: Maybe<SetMangaMetaPayload>;
  setMangaMetas: Maybe<SetMangaMetasPayload>;
  setSettings: SetSettingsPayload;
  setSourceMeta: Maybe<SetSourceMetaPayload>;
  setSourceMetas: Maybe<SetSourceMetasPayload>;
  startDownloader: Maybe<StartDownloaderPayload>;
  startSync: StartSyncPayload;
  stopDownloader: Maybe<StopDownloaderPayload>;
  trackProgress: Maybe<TrackProgressPayload>;
  unbindTrack: UnbindTrackPayload;
  updateCategories: Maybe<UpdateCategoriesPayload>;
  updateCategory: Maybe<UpdateCategoryPayload>;
  updateCategoryManga: Maybe<UpdateCategoryMangaPayload>;
  updateCategoryOrder: Maybe<UpdateCategoryOrderPayload>;
  updateChapter: Maybe<UpdateChapterPayload>;
  updateChapters: Maybe<UpdateChaptersPayload>;
  updateExtension: Maybe<UpdateExtensionPayload>;
  updateExtensions: Maybe<UpdateExtensionsPayload>;
  updateLibrary: Maybe<UpdateLibraryPayload>;
  updateLibraryManga: Maybe<UpdateLibraryMangaPayload>;
  updateManga: Maybe<UpdateMangaPayload>;
  updateMangaCategories: Maybe<UpdateMangaCategoriesPayload>;
  updateMangas: Maybe<UpdateMangasPayload>;
  updateMangasCategories: Maybe<UpdateMangasCategoriesPayload>;
  updateSourcePreference: Maybe<UpdateSourcePreferencePayload>;
  updateStop: UpdateStopPayload;
  updateTrack: UpdateTrackPayload;
  updateWebUI: Maybe<WebUiUpdatePayload>;
};


export type MutationAddExtensionStoreArgs = {
  input: AddExtensionStoreInput;
};


export type MutationBindTrackArgs = {
  input: BindTrackInput;
};


export type MutationBindTrackRecordArgs = {
  input: BindTrackRecordInput;
};


export type MutationClearCachedImagesArgs = {
  input: ClearCachedImagesInput;
};


export type MutationClearCookiesAndCacheArgs = {
  input?: InputMaybe<ClearCookiesAndCacheInput>;
};


export type MutationClearDownloaderArgs = {
  input: ClearDownloaderInput;
};


export type MutationConnectKoSyncAccountArgs = {
  input: ConnectKoSyncAccountInput;
};


export type MutationCreateBackupArgs = {
  input?: InputMaybe<CreateBackupInput>;
};


export type MutationCreateCategoryArgs = {
  input: CreateCategoryInput;
};


export type MutationDeleteCategoryArgs = {
  input: DeleteCategoryInput;
};


export type MutationDeleteCategoryMetaArgs = {
  input: DeleteCategoryMetaInput;
};


export type MutationDeleteCategoryMetasArgs = {
  input: DeleteCategoryMetasInput;
};


export type MutationDeleteChapterMetaArgs = {
  input: DeleteChapterMetaInput;
};


export type MutationDeleteChapterMetasArgs = {
  input: DeleteChapterMetasInput;
};


export type MutationDeleteDownloadedChapterArgs = {
  input: DeleteDownloadedChapterInput;
};


export type MutationDeleteDownloadedChaptersArgs = {
  input: DeleteDownloadedChaptersInput;
};


export type MutationDeleteGlobalMetaArgs = {
  input: DeleteGlobalMetaInput;
};


export type MutationDeleteGlobalMetasArgs = {
  input: DeleteGlobalMetasInput;
};


export type MutationDeleteMangaMetaArgs = {
  input: DeleteMangaMetaInput;
};


export type MutationDeleteMangaMetasArgs = {
  input: DeleteMangaMetasInput;
};


export type MutationDeleteSourceMetaArgs = {
  input: DeleteSourceMetaInput;
};


export type MutationDeleteSourceMetasArgs = {
  input: DeleteSourceMetasInput;
};


export type MutationDequeueChapterDownloadArgs = {
  input: DequeueChapterDownloadInput;
};


export type MutationDequeueChapterDownloadsArgs = {
  input: DequeueChapterDownloadsInput;
};


export type MutationEnqueueChapterDownloadArgs = {
  input: EnqueueChapterDownloadInput;
};


export type MutationEnqueueChapterDownloadsArgs = {
  input: EnqueueChapterDownloadsInput;
};


export type MutationFetchChapterPagesArgs = {
  input: FetchChapterPagesInput;
};


export type MutationFetchChaptersArgs = {
  input: FetchChaptersInput;
};


export type MutationFetchExtensionsArgs = {
  input: FetchExtensionsInput;
};


export type MutationFetchMangaArgs = {
  input: FetchMangaInput;
};


export type MutationFetchMangaAndChaptersArgs = {
  input: FetchMangaAndChaptersInput;
};


export type MutationFetchSourceMangaArgs = {
  input: FetchSourceMangaInput;
};


export type MutationFetchTrackArgs = {
  input: FetchTrackInput;
};


export type MutationInstallExternalExtensionArgs = {
  input: InstallExternalExtensionInput;
};


export type MutationLoginArgs = {
  input: LoginInput;
};


export type MutationLoginTrackerCredentialsArgs = {
  input: LoginTrackerCredentialsInput;
};


export type MutationLoginTrackerOAuthArgs = {
  input: LoginTrackerOAuthInput;
};


export type MutationLogoutKoSyncAccountArgs = {
  input: LogoutKoSyncAccountInput;
};


export type MutationLogoutTrackerArgs = {
  input: LogoutTrackerInput;
};


export type MutationPullKoSyncProgressArgs = {
  input: PullKoSyncProgressInput;
};


export type MutationPushKoSyncProgressArgs = {
  input: PushKoSyncProgressInput;
};


export type MutationRefreshTokenArgs = {
  input: RefreshTokenInput;
};


export type MutationRemoveExtensionStoreArgs = {
  input: RemoveExtensionStoreInput;
};


export type MutationReorderChapterDownloadArgs = {
  input: ReorderChapterDownloadInput;
};


export type MutationReorderChapterDownloadsArgs = {
  input: ReorderChapterDownloadsInput;
};


export type MutationResetSettingsArgs = {
  input: ResetSettingsInput;
};


export type MutationRestoreBackupArgs = {
  input: RestoreBackupInput;
};


export type MutationSetCategoryMetaArgs = {
  input: SetCategoryMetaInput;
};


export type MutationSetCategoryMetasArgs = {
  input: SetCategoryMetasInput;
};


export type MutationSetChapterMetaArgs = {
  input: SetChapterMetaInput;
};


export type MutationSetChapterMetasArgs = {
  input: SetChapterMetasInput;
};


export type MutationSetGlobalMetaArgs = {
  input: SetGlobalMetaInput;
};


export type MutationSetGlobalMetasArgs = {
  input: SetGlobalMetasInput;
};


export type MutationSetMangaMetaArgs = {
  input: SetMangaMetaInput;
};


export type MutationSetMangaMetasArgs = {
  input: SetMangaMetasInput;
};


export type MutationSetSettingsArgs = {
  input: SetSettingsInput;
};


export type MutationSetSourceMetaArgs = {
  input: SetSourceMetaInput;
};


export type MutationSetSourceMetasArgs = {
  input: SetSourceMetasInput;
};


export type MutationStartDownloaderArgs = {
  input: StartDownloaderInput;
};


export type MutationStartSyncArgs = {
  input: StartSyncInput;
};


export type MutationStopDownloaderArgs = {
  input: StopDownloaderInput;
};


export type MutationTrackProgressArgs = {
  input: TrackProgressInput;
};


export type MutationUnbindTrackArgs = {
  input: UnbindTrackInput;
};


export type MutationUpdateCategoriesArgs = {
  input: UpdateCategoriesInput;
};


export type MutationUpdateCategoryArgs = {
  input: UpdateCategoryInput;
};


export type MutationUpdateCategoryMangaArgs = {
  input: UpdateCategoryMangaInput;
};


export type MutationUpdateCategoryOrderArgs = {
  input: UpdateCategoryOrderInput;
};


export type MutationUpdateChapterArgs = {
  input: UpdateChapterInput;
};


export type MutationUpdateChaptersArgs = {
  input: UpdateChaptersInput;
};


export type MutationUpdateExtensionArgs = {
  input: UpdateExtensionInput;
};


export type MutationUpdateExtensionsArgs = {
  input: UpdateExtensionsInput;
};


export type MutationUpdateLibraryArgs = {
  input: UpdateLibraryInput;
};


export type MutationUpdateLibraryMangaArgs = {
  input: UpdateLibraryMangaInput;
};


export type MutationUpdateMangaArgs = {
  input: UpdateMangaInput;
};


export type MutationUpdateMangaCategoriesArgs = {
  input: UpdateMangaCategoriesInput;
};


export type MutationUpdateMangasArgs = {
  input: UpdateMangasInput;
};


export type MutationUpdateMangasCategoriesArgs = {
  input: UpdateMangasCategoriesInput;
};


export type MutationUpdateSourcePreferenceArgs = {
  input: UpdateSourcePreferenceInput;
};


export type MutationUpdateStopArgs = {
  input: UpdateStopInput;
};


export type MutationUpdateTrackArgs = {
  input: UpdateTrackInput;
};


export type MutationUpdateWebUiArgs = {
  input: WebUiUpdateInput;
};

export type Node = CategoryMetaType | CategoryType | ChapterMetaType | ChapterType | DownloadType | DownloadUpdate | ExtensionStoreType | ExtensionType | GlobalMetaType | MangaMetaType | MangaType | PartialSettingsType | SettingsType | SourceMetaType | SourceType | TrackRecordType | TrackerType;

export type NodeList = {
  /** A list of edges which contains the [T] and cursor to aid in pagination. */
  edges: Array<Edge>;
  /** A list of [T] objects. */
  nodes: Array<Node>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of all nodes you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

export type OsInfo = {
  build: Maybe<Scalars['String']['output']>;
  name: Scalars['String']['output'];
  version: Scalars['String']['output'];
};

export type PageInfo = {
  /** When paginating forwards, the cursor to continue. */
  endCursor: Maybe<Scalars['Cursor']['output']>;
  /** When paginating forwards, are there more items? */
  hasNextPage: Scalars['Boolean']['output'];
  /** When paginating backwards, are there more items? */
  hasPreviousPage: Scalars['Boolean']['output'];
  /** When paginating backwards, the cursor to continue. */
  startCursor: Maybe<Scalars['Cursor']['output']>;
};

export type PartialBackupFlagsInput = {
  includeCategories?: InputMaybe<Scalars['Boolean']['input']>;
  includeChapters?: InputMaybe<Scalars['Boolean']['input']>;
  includeClientData?: InputMaybe<Scalars['Boolean']['input']>;
  includeHistory?: InputMaybe<Scalars['Boolean']['input']>;
  includeManga?: InputMaybe<Scalars['Boolean']['input']>;
  includeServerSettings?: InputMaybe<Scalars['Boolean']['input']>;
  includeTracking?: InputMaybe<Scalars['Boolean']['input']>;
};

export type PartialSettingsType = Settings & {
  authMode: Maybe<AuthMode>;
  authPassword: Maybe<Scalars['String']['output']>;
  authUsername: Maybe<Scalars['String']['output']>;
  autoBackupIncludeCategories: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeChapters: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeClientData: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeHistory: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeManga: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeServerSettings: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeTracking: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Replaced with autoDownloadNewChaptersLimit, replace with autoDownloadNewChaptersLimit */
  autoDownloadAheadLimit: Maybe<Scalars['Int']['output']>;
  autoDownloadIgnoreReUploads: Maybe<Scalars['Boolean']['output']>;
  autoDownloadNewChapters: Maybe<Scalars['Boolean']['output']>;
  autoDownloadNewChaptersLimit: Maybe<Scalars['Int']['output']>;
  backupInterval: Maybe<Scalars['Int']['output']>;
  backupPath: Maybe<Scalars['String']['output']>;
  backupTTL: Maybe<Scalars['Int']['output']>;
  backupTime: Maybe<Scalars['String']['output']>;
  /** @deprecated Removed - prefer authMode, replace with authMode */
  basicAuthEnabled: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Removed - prefer authPassword, replace with authPassword */
  basicAuthPassword: Maybe<Scalars['String']['output']>;
  /** @deprecated Removed - prefer authUsername, replace with authUsername */
  basicAuthUsername: Maybe<Scalars['String']['output']>;
  databasePassword: Maybe<Scalars['String']['output']>;
  databaseType: Maybe<DatabaseType>;
  databaseUrl: Maybe<Scalars['String']['output']>;
  databaseUsername: Maybe<Scalars['String']['output']>;
  debugLogsEnabled: Maybe<Scalars['Boolean']['output']>;
  downloadAsCbz: Maybe<Scalars['Boolean']['output']>;
  downloadConversions: Maybe<Array<SettingsDownloadConversionType>>;
  downloadsPath: Maybe<Scalars['String']['output']>;
  electronPath: Maybe<Scalars['String']['output']>;
  excludeCompleted: Maybe<Scalars['Boolean']['output']>;
  excludeEntryWithUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  excludeNotStarted: Maybe<Scalars['Boolean']['output']>;
  excludeUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Replaced with addExtensionStore and removeExtensionStore mutations, replace with extensionStores */
  extensionRepos: Maybe<Array<Scalars['String']['output']>>;
  flareSolverrAsResponseFallback: Maybe<Scalars['Boolean']['output']>;
  flareSolverrEnabled: Maybe<Scalars['Boolean']['output']>;
  flareSolverrSessionName: Maybe<Scalars['String']['output']>;
  flareSolverrSessionTtl: Maybe<Scalars['Int']['output']>;
  flareSolverrTimeout: Maybe<Scalars['Int']['output']>;
  flareSolverrUrl: Maybe<Scalars['String']['output']>;
  globalUpdateInterval: Maybe<Scalars['Float']['output']>;
  /** @deprecated Removed - does not do anything */
  gqlDebugLogsEnabled: Maybe<Scalars['Boolean']['output']>;
  initialOpenInBrowserEnabled: Maybe<Scalars['Boolean']['output']>;
  ip: Maybe<Scalars['String']['output']>;
  jwtAudience: Maybe<Scalars['String']['output']>;
  jwtRefreshExpiry: Maybe<Scalars['Duration']['output']>;
  jwtTokenExpiry: Maybe<Scalars['Duration']['output']>;
  kcefEnabled: Maybe<Scalars['Boolean']['output']>;
  koreaderSyncChecksumMethod: Maybe<KoreaderSyncChecksumMethod>;
  /** @deprecated Moved to preference store. Is supposed to be random and gets auto generated, replace with MOVE TO PREFERENCES */
  koreaderSyncDeviceId: Maybe<Scalars['String']['output']>;
  koreaderSyncPercentageTolerance: Maybe<Scalars['Float']['output']>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncServerUrl: Maybe<Scalars['String']['output']>;
  /** @deprecated Replaced with koreaderSyncStrategyForward and koreaderSyncStrategyBackward, replace with koreaderSyncStrategyForward, koreaderSyncStrategyBackward */
  koreaderSyncStrategy: Maybe<KoreaderSyncLegacyStrategy>;
  koreaderSyncStrategyBackward: Maybe<KoreaderSyncConflictStrategy>;
  koreaderSyncStrategyForward: Maybe<KoreaderSyncConflictStrategy>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUserkey: Maybe<Scalars['String']['output']>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUsername: Maybe<Scalars['String']['output']>;
  localSourcePath: Maybe<Scalars['String']['output']>;
  maxLogFileSize: Maybe<Scalars['String']['output']>;
  maxLogFiles: Maybe<Scalars['Int']['output']>;
  maxLogFolderSize: Maybe<Scalars['String']['output']>;
  maxSourcesInParallel: Maybe<Scalars['Int']['output']>;
  opdsCbzMimetype: Maybe<CbzMediaType>;
  opdsChapterSortOrder: Maybe<SortOrder>;
  opdsEnablePageReadProgress: Maybe<Scalars['Boolean']['output']>;
  opdsItemsPerPage: Maybe<Scalars['Int']['output']>;
  opdsMarkAsReadOnDownload: Maybe<Scalars['Boolean']['output']>;
  opdsShowOnlyDownloadedChapters: Maybe<Scalars['Boolean']['output']>;
  opdsShowOnlyUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  opdsSkipChapterMetadataFeed: Maybe<Scalars['Boolean']['output']>;
  opdsUseBinaryFileSizes: Maybe<Scalars['Boolean']['output']>;
  port: Maybe<Scalars['Int']['output']>;
  serveConversions: Maybe<Array<SettingsDownloadConversionType>>;
  socksProxyEnabled: Maybe<Scalars['Boolean']['output']>;
  socksProxyHost: Maybe<Scalars['String']['output']>;
  socksProxyPassword: Maybe<Scalars['String']['output']>;
  socksProxyPort: Maybe<Scalars['String']['output']>;
  socksProxyUsername: Maybe<Scalars['String']['output']>;
  socksProxyVersion: Maybe<Scalars['Int']['output']>;
  syncDataCategories: Maybe<Scalars['Boolean']['output']>;
  syncDataChapters: Maybe<Scalars['Boolean']['output']>;
  syncDataHistory: Maybe<Scalars['Boolean']['output']>;
  syncDataManga: Maybe<Scalars['Boolean']['output']>;
  syncDataTracking: Maybe<Scalars['Boolean']['output']>;
  syncInterval: Maybe<Scalars['Duration']['output']>;
  syncYomiApiKey: Maybe<Scalars['String']['output']>;
  syncYomiEnabled: Maybe<Scalars['Boolean']['output']>;
  syncYomiHost: Maybe<Scalars['String']['output']>;
  systemTrayEnabled: Maybe<Scalars['Boolean']['output']>;
  updateMangas: Maybe<Scalars['Boolean']['output']>;
  useHikariConnectionPool: Maybe<Scalars['Boolean']['output']>;
  webUIChannel: Maybe<WebUiChannel>;
  webUIFlavor: Maybe<WebUiFlavor>;
  webUIInterface: Maybe<WebUiInterface>;
  webUIUpdateCheckInterval: Maybe<Scalars['Float']['output']>;
};

export type PartialSettingsTypeInput = {
  authMode?: InputMaybe<AuthMode>;
  authPassword?: InputMaybe<Scalars['String']['input']>;
  authUsername?: InputMaybe<Scalars['String']['input']>;
  autoBackupIncludeCategories?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeChapters?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeClientData?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeHistory?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeManga?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeServerSettings?: InputMaybe<Scalars['Boolean']['input']>;
  autoBackupIncludeTracking?: InputMaybe<Scalars['Boolean']['input']>;
  autoDownloadIgnoreReUploads?: InputMaybe<Scalars['Boolean']['input']>;
  autoDownloadNewChapters?: InputMaybe<Scalars['Boolean']['input']>;
  autoDownloadNewChaptersLimit?: InputMaybe<Scalars['Int']['input']>;
  backupInterval?: InputMaybe<Scalars['Int']['input']>;
  backupPath?: InputMaybe<Scalars['String']['input']>;
  backupTTL?: InputMaybe<Scalars['Int']['input']>;
  backupTime?: InputMaybe<Scalars['String']['input']>;
  databasePassword?: InputMaybe<Scalars['String']['input']>;
  databaseType?: InputMaybe<DatabaseType>;
  databaseUrl?: InputMaybe<Scalars['String']['input']>;
  databaseUsername?: InputMaybe<Scalars['String']['input']>;
  debugLogsEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  downloadAsCbz?: InputMaybe<Scalars['Boolean']['input']>;
  downloadConversions?: InputMaybe<Array<SettingsDownloadConversionTypeInput>>;
  downloadsPath?: InputMaybe<Scalars['String']['input']>;
  electronPath?: InputMaybe<Scalars['String']['input']>;
  excludeCompleted?: InputMaybe<Scalars['Boolean']['input']>;
  excludeEntryWithUnreadChapters?: InputMaybe<Scalars['Boolean']['input']>;
  excludeNotStarted?: InputMaybe<Scalars['Boolean']['input']>;
  excludeUnreadChapters?: InputMaybe<Scalars['Boolean']['input']>;
  flareSolverrAsResponseFallback?: InputMaybe<Scalars['Boolean']['input']>;
  flareSolverrEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  flareSolverrSessionName?: InputMaybe<Scalars['String']['input']>;
  flareSolverrSessionTtl?: InputMaybe<Scalars['Int']['input']>;
  flareSolverrTimeout?: InputMaybe<Scalars['Int']['input']>;
  flareSolverrUrl?: InputMaybe<Scalars['String']['input']>;
  globalUpdateInterval?: InputMaybe<Scalars['Float']['input']>;
  initialOpenInBrowserEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  ip?: InputMaybe<Scalars['String']['input']>;
  jwtAudience?: InputMaybe<Scalars['String']['input']>;
  jwtRefreshExpiry?: InputMaybe<Scalars['Duration']['input']>;
  jwtTokenExpiry?: InputMaybe<Scalars['Duration']['input']>;
  kcefEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  koreaderSyncChecksumMethod?: InputMaybe<KoreaderSyncChecksumMethod>;
  koreaderSyncPercentageTolerance?: InputMaybe<Scalars['Float']['input']>;
  koreaderSyncStrategyBackward?: InputMaybe<KoreaderSyncConflictStrategy>;
  koreaderSyncStrategyForward?: InputMaybe<KoreaderSyncConflictStrategy>;
  localSourcePath?: InputMaybe<Scalars['String']['input']>;
  maxLogFileSize?: InputMaybe<Scalars['String']['input']>;
  maxLogFiles?: InputMaybe<Scalars['Int']['input']>;
  maxLogFolderSize?: InputMaybe<Scalars['String']['input']>;
  maxSourcesInParallel?: InputMaybe<Scalars['Int']['input']>;
  opdsCbzMimetype?: InputMaybe<CbzMediaType>;
  opdsChapterSortOrder?: InputMaybe<SortOrder>;
  opdsEnablePageReadProgress?: InputMaybe<Scalars['Boolean']['input']>;
  opdsItemsPerPage?: InputMaybe<Scalars['Int']['input']>;
  opdsMarkAsReadOnDownload?: InputMaybe<Scalars['Boolean']['input']>;
  opdsShowOnlyDownloadedChapters?: InputMaybe<Scalars['Boolean']['input']>;
  opdsShowOnlyUnreadChapters?: InputMaybe<Scalars['Boolean']['input']>;
  opdsSkipChapterMetadataFeed?: InputMaybe<Scalars['Boolean']['input']>;
  opdsUseBinaryFileSizes?: InputMaybe<Scalars['Boolean']['input']>;
  port?: InputMaybe<Scalars['Int']['input']>;
  serveConversions?: InputMaybe<Array<SettingsDownloadConversionTypeInput>>;
  socksProxyEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  socksProxyHost?: InputMaybe<Scalars['String']['input']>;
  socksProxyPassword?: InputMaybe<Scalars['String']['input']>;
  socksProxyPort?: InputMaybe<Scalars['String']['input']>;
  socksProxyUsername?: InputMaybe<Scalars['String']['input']>;
  socksProxyVersion?: InputMaybe<Scalars['Int']['input']>;
  syncDataCategories?: InputMaybe<Scalars['Boolean']['input']>;
  syncDataChapters?: InputMaybe<Scalars['Boolean']['input']>;
  syncDataHistory?: InputMaybe<Scalars['Boolean']['input']>;
  syncDataManga?: InputMaybe<Scalars['Boolean']['input']>;
  syncDataTracking?: InputMaybe<Scalars['Boolean']['input']>;
  syncInterval?: InputMaybe<Scalars['Duration']['input']>;
  syncYomiApiKey?: InputMaybe<Scalars['String']['input']>;
  syncYomiEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  syncYomiHost?: InputMaybe<Scalars['String']['input']>;
  systemTrayEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  updateMangas?: InputMaybe<Scalars['Boolean']['input']>;
  useHikariConnectionPool?: InputMaybe<Scalars['Boolean']['input']>;
  webUIChannel?: InputMaybe<WebUiChannel>;
  webUIFlavor?: InputMaybe<WebUiFlavor>;
  webUIInterface?: InputMaybe<WebUiInterface>;
  webUIUpdateCheckInterval?: InputMaybe<Scalars['Float']['input']>;
};

export type PlatformInfo = {
  arch: Scalars['String']['output'];
  headless: Scalars['Boolean']['output'];
  jvm: JvmInfo;
  os: OsInfo;
};

export type Preference = CheckBoxPreference | EditTextPreference | ListPreference | MultiSelectListPreference | SwitchPreference;

export type PullKoSyncProgressInput = {
  chapterId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type PullKoSyncProgressPayload = {
  chapter: Maybe<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  syncConflict: Maybe<SyncConflictInfoType>;
};

export type PushKoSyncProgressInput = {
  chapterId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type PushKoSyncProgressPayload = {
  chapter: Maybe<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type Query = {
  aboutServer: AboutServerPayload;
  aboutWebUI: AboutWebUi;
  categories: CategoryNodeList;
  category: CategoryType;
  chapter: ChapterType;
  chapters: ChapterNodeList;
  checkForServerUpdates: Array<CheckForServerUpdatesPayload>;
  checkForWebUIUpdate: WebUiUpdateCheck;
  downloadStatus: DownloadStatus;
  extension: ExtensionType;
  extensionStore: ExtensionStoreType;
  extensionStores: ExtensionStoreNodeList;
  extensions: ExtensionNodeList;
  getWebUIUpdateStatus: WebUiUpdateStatus;
  koSyncStatus: KoSyncStatusPayload;
  lastSyncStatus: Maybe<SyncStatus>;
  lastUpdateTimestamp: LastUpdateTimestampPayload;
  libraryUpdateStatus: LibraryUpdateStatus;
  manga: MangaType;
  mangas: MangaNodeList;
  meta: GlobalMetaType;
  metas: GlobalMetaNodeList;
  restoreStatus: Maybe<BackupRestoreStatus>;
  searchTracker: SearchTrackerPayload;
  settings: SettingsType;
  source: SourceType;
  sources: SourceNodeList;
  trackRecord: TrackRecordType;
  trackRecords: TrackRecordNodeList;
  tracker: TrackerType;
  trackers: TrackerNodeList;
  /** @deprecated Replaced with libraryUpdateStatus, replace with libraryUpdateStatus */
  updateStatus: UpdateStatus;
  validateBackup: ValidateBackupResult;
};


export type QueryCategoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<CategoryConditionInput>;
  filter?: InputMaybe<CategoryFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<CategoryOrderInput>>;
};


export type QueryCategoryArgs = {
  id: Scalars['Int']['input'];
};


export type QueryChapterArgs = {
  id: Scalars['Int']['input'];
};


export type QueryChaptersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ChapterConditionInput>;
  filter?: InputMaybe<ChapterFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<ChapterOrderInput>>;
};


export type QueryExtensionArgs = {
  pkgName: Scalars['String']['input'];
};


export type QueryExtensionStoreArgs = {
  indexUrl: Scalars['String']['input'];
};


export type QueryExtensionStoresArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ExtensionStoreConditionInput>;
  filter?: InputMaybe<ExtensionStoreFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<ExtensionStoreOrderInput>>;
};


export type QueryExtensionsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ExtensionConditionInput>;
  filter?: InputMaybe<ExtensionFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<ExtensionOrderInput>>;
};


export type QueryMangaArgs = {
  id: Scalars['Int']['input'];
};


export type QueryMangasArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<MangaConditionInput>;
  filter?: InputMaybe<MangaFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<MangaOrderInput>>;
};


export type QueryMetaArgs = {
  key: Scalars['String']['input'];
};


export type QueryMetasArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<MetaConditionInput>;
  filter?: InputMaybe<MetaFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<MetaOrderInput>>;
};


export type QueryRestoreStatusArgs = {
  id: Scalars['String']['input'];
};


export type QuerySearchTrackerArgs = {
  input: SearchTrackerInput;
};


export type QuerySourceArgs = {
  id: Scalars['LongString']['input'];
};


export type QuerySourcesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SourceConditionInput>;
  filter?: InputMaybe<SourceFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<SourceOrderInput>>;
};


export type QueryTrackRecordArgs = {
  id: Scalars['Int']['input'];
};


export type QueryTrackRecordsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TrackRecordConditionInput>;
  filter?: InputMaybe<TrackRecordFilterInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<TrackRecordOrderInput>>;
};


export type QueryTrackerArgs = {
  id: Scalars['Int']['input'];
};


export type QueryTrackersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TrackerConditionInput>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  order?: InputMaybe<Array<TrackerOrderInput>>;
};


export type QueryValidateBackupArgs = {
  input: ValidateBackupInput;
};

export type RefreshTokenInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  refreshToken: Scalars['String']['input'];
};

export type RefreshTokenPayload = {
  accessToken: Scalars['String']['output'];
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type RemoveExtensionStoreInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  indexUrl: Scalars['String']['input'];
};

export type RemoveExtensionStorePayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extensionStore: Maybe<ExtensionStoreType>;
};

export type ReorderChapterDownloadInput = {
  chapterId: Scalars['Int']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  to: Scalars['Int']['input'];
};

export type ReorderChapterDownloadPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type ReorderChapterDownloadsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  reorders: Array<ChapterDownloadReorderInput>;
};

export type ResetSettingsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type ResetSettingsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  settings: SettingsType;
};

export type RestoreBackupInput = {
  backup: Scalars['Upload']['input'];
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  flags?: InputMaybe<PartialBackupFlagsInput>;
};

export type RestoreBackupPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  id: Scalars['String']['output'];
  status: Maybe<BackupRestoreStatus>;
};

export type SearchTrackerInput = {
  query: Scalars['String']['input'];
  trackerId: Scalars['Int']['input'];
};

export type SearchTrackerPayload = {
  trackSearches: Array<TrackSearchType>;
};

export type SelectFilter = {
  default: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  values: Array<Scalars['String']['output']>;
};

export type SeparatorFilter = {
  name: Scalars['String']['output'];
};

export type SetCategoryMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  meta: CategoryMetaTypeInput;
};

export type SetCategoryMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: CategoryMetaType;
};

export type SetCategoryMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<SetCategoryMetasItemInput>;
};

export type SetCategoryMetasItemInput = {
  categoryIds: Array<Scalars['Int']['input']>;
  metas: Array<MetaInput>;
};

export type SetCategoryMetasPayload = {
  categories: Array<CategoryType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<CategoryMetaType>;
};

export type SetChapterMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  meta: ChapterMetaTypeInput;
};

export type SetChapterMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: ChapterMetaType;
};

export type SetChapterMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<SetChapterMetasItemInput>;
};

export type SetChapterMetasItemInput = {
  chapterIds: Array<Scalars['Int']['input']>;
  metas: Array<MetaInput>;
};

export type SetChapterMetasPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<ChapterMetaType>;
};

export type SetGlobalMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  meta: GlobalMetaTypeInput;
};

export type SetGlobalMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: GlobalMetaType;
};

export type SetGlobalMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  metas: Array<MetaInput>;
};

export type SetGlobalMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<GlobalMetaType>;
};

export type SetMangaMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  meta: MangaMetaTypeInput;
};

export type SetMangaMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: MangaMetaType;
};

export type SetMangaMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<SetMangaMetasItemInput>;
};

export type SetMangaMetasItemInput = {
  mangaIds: Array<Scalars['Int']['input']>;
  metas: Array<MetaInput>;
};

export type SetMangaMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  mangas: Array<MangaType>;
  metas: Array<MangaMetaType>;
};

export type SetSettingsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  settings: PartialSettingsTypeInput;
};

export type SetSettingsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  settings: SettingsType;
};

export type SetSourceMetaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  meta: SourceMetaTypeInput;
};

export type SetSourceMetaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  meta: SourceMetaType;
};

export type SetSourceMetasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  items: Array<SetSourceMetasItemInput>;
};

export type SetSourceMetasItemInput = {
  metas: Array<MetaInput>;
  sourceIds: Array<Scalars['LongString']['input']>;
};

export type SetSourceMetasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  metas: Array<SourceMetaType>;
  sources: Array<SourceType>;
};

export type Settings = {
  authMode: Maybe<AuthMode>;
  authPassword: Maybe<Scalars['String']['output']>;
  authUsername: Maybe<Scalars['String']['output']>;
  autoBackupIncludeCategories: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeChapters: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeClientData: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeHistory: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeManga: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeServerSettings: Maybe<Scalars['Boolean']['output']>;
  autoBackupIncludeTracking: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Replaced with autoDownloadNewChaptersLimit, replace with autoDownloadNewChaptersLimit */
  autoDownloadAheadLimit: Maybe<Scalars['Int']['output']>;
  autoDownloadIgnoreReUploads: Maybe<Scalars['Boolean']['output']>;
  autoDownloadNewChapters: Maybe<Scalars['Boolean']['output']>;
  autoDownloadNewChaptersLimit: Maybe<Scalars['Int']['output']>;
  backupInterval: Maybe<Scalars['Int']['output']>;
  backupPath: Maybe<Scalars['String']['output']>;
  backupTTL: Maybe<Scalars['Int']['output']>;
  backupTime: Maybe<Scalars['String']['output']>;
  /** @deprecated Removed - prefer authMode, replace with authMode */
  basicAuthEnabled: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Removed - prefer authPassword, replace with authPassword */
  basicAuthPassword: Maybe<Scalars['String']['output']>;
  /** @deprecated Removed - prefer authUsername, replace with authUsername */
  basicAuthUsername: Maybe<Scalars['String']['output']>;
  databasePassword: Maybe<Scalars['String']['output']>;
  databaseType: Maybe<DatabaseType>;
  databaseUrl: Maybe<Scalars['String']['output']>;
  databaseUsername: Maybe<Scalars['String']['output']>;
  debugLogsEnabled: Maybe<Scalars['Boolean']['output']>;
  downloadAsCbz: Maybe<Scalars['Boolean']['output']>;
  downloadConversions: Maybe<Array<SettingsDownloadConversion>>;
  downloadsPath: Maybe<Scalars['String']['output']>;
  electronPath: Maybe<Scalars['String']['output']>;
  excludeCompleted: Maybe<Scalars['Boolean']['output']>;
  excludeEntryWithUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  excludeNotStarted: Maybe<Scalars['Boolean']['output']>;
  excludeUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  /** @deprecated Replaced with addExtensionStore and removeExtensionStore mutations, replace with extensionStores */
  extensionRepos: Maybe<Array<Scalars['String']['output']>>;
  flareSolverrAsResponseFallback: Maybe<Scalars['Boolean']['output']>;
  flareSolverrEnabled: Maybe<Scalars['Boolean']['output']>;
  flareSolverrSessionName: Maybe<Scalars['String']['output']>;
  flareSolverrSessionTtl: Maybe<Scalars['Int']['output']>;
  flareSolverrTimeout: Maybe<Scalars['Int']['output']>;
  flareSolverrUrl: Maybe<Scalars['String']['output']>;
  globalUpdateInterval: Maybe<Scalars['Float']['output']>;
  /** @deprecated Removed - does not do anything */
  gqlDebugLogsEnabled: Maybe<Scalars['Boolean']['output']>;
  initialOpenInBrowserEnabled: Maybe<Scalars['Boolean']['output']>;
  ip: Maybe<Scalars['String']['output']>;
  jwtAudience: Maybe<Scalars['String']['output']>;
  jwtRefreshExpiry: Maybe<Scalars['Duration']['output']>;
  jwtTokenExpiry: Maybe<Scalars['Duration']['output']>;
  kcefEnabled: Maybe<Scalars['Boolean']['output']>;
  koreaderSyncChecksumMethod: Maybe<KoreaderSyncChecksumMethod>;
  /** @deprecated Moved to preference store. Is supposed to be random and gets auto generated, replace with MOVE TO PREFERENCES */
  koreaderSyncDeviceId: Maybe<Scalars['String']['output']>;
  koreaderSyncPercentageTolerance: Maybe<Scalars['Float']['output']>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncServerUrl: Maybe<Scalars['String']['output']>;
  /** @deprecated Replaced with koreaderSyncStrategyForward and koreaderSyncStrategyBackward, replace with koreaderSyncStrategyForward, koreaderSyncStrategyBackward */
  koreaderSyncStrategy: Maybe<KoreaderSyncLegacyStrategy>;
  koreaderSyncStrategyBackward: Maybe<KoreaderSyncConflictStrategy>;
  koreaderSyncStrategyForward: Maybe<KoreaderSyncConflictStrategy>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUserkey: Maybe<Scalars['String']['output']>;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUsername: Maybe<Scalars['String']['output']>;
  localSourcePath: Maybe<Scalars['String']['output']>;
  maxLogFileSize: Maybe<Scalars['String']['output']>;
  maxLogFiles: Maybe<Scalars['Int']['output']>;
  maxLogFolderSize: Maybe<Scalars['String']['output']>;
  maxSourcesInParallel: Maybe<Scalars['Int']['output']>;
  opdsCbzMimetype: Maybe<CbzMediaType>;
  opdsChapterSortOrder: Maybe<SortOrder>;
  opdsEnablePageReadProgress: Maybe<Scalars['Boolean']['output']>;
  opdsItemsPerPage: Maybe<Scalars['Int']['output']>;
  opdsMarkAsReadOnDownload: Maybe<Scalars['Boolean']['output']>;
  opdsShowOnlyDownloadedChapters: Maybe<Scalars['Boolean']['output']>;
  opdsShowOnlyUnreadChapters: Maybe<Scalars['Boolean']['output']>;
  opdsSkipChapterMetadataFeed: Maybe<Scalars['Boolean']['output']>;
  opdsUseBinaryFileSizes: Maybe<Scalars['Boolean']['output']>;
  port: Maybe<Scalars['Int']['output']>;
  serveConversions: Maybe<Array<SettingsDownloadConversion>>;
  socksProxyEnabled: Maybe<Scalars['Boolean']['output']>;
  socksProxyHost: Maybe<Scalars['String']['output']>;
  socksProxyPassword: Maybe<Scalars['String']['output']>;
  socksProxyPort: Maybe<Scalars['String']['output']>;
  socksProxyUsername: Maybe<Scalars['String']['output']>;
  socksProxyVersion: Maybe<Scalars['Int']['output']>;
  syncDataCategories: Maybe<Scalars['Boolean']['output']>;
  syncDataChapters: Maybe<Scalars['Boolean']['output']>;
  syncDataHistory: Maybe<Scalars['Boolean']['output']>;
  syncDataManga: Maybe<Scalars['Boolean']['output']>;
  syncDataTracking: Maybe<Scalars['Boolean']['output']>;
  syncInterval: Maybe<Scalars['Duration']['output']>;
  syncYomiApiKey: Maybe<Scalars['String']['output']>;
  syncYomiEnabled: Maybe<Scalars['Boolean']['output']>;
  syncYomiHost: Maybe<Scalars['String']['output']>;
  systemTrayEnabled: Maybe<Scalars['Boolean']['output']>;
  updateMangas: Maybe<Scalars['Boolean']['output']>;
  useHikariConnectionPool: Maybe<Scalars['Boolean']['output']>;
  webUIChannel: Maybe<WebUiChannel>;
  webUIFlavor: Maybe<WebUiFlavor>;
  webUIInterface: Maybe<WebUiInterface>;
  webUIUpdateCheckInterval: Maybe<Scalars['Float']['output']>;
};

export type SettingsDownloadConversion = {
  callTimeout: Maybe<Scalars['Duration']['output']>;
  compressionLevel: Maybe<Scalars['Float']['output']>;
  connectTimeout: Maybe<Scalars['Duration']['output']>;
  headers: Maybe<Array<SettingsDownloadConversionHeader>>;
  mimeType: Scalars['String']['output'];
  target: Scalars['String']['output'];
};

export type SettingsDownloadConversionHeader = {
  name: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type SettingsDownloadConversionHeaderType = SettingsDownloadConversionHeader & {
  name: Scalars['String']['output'];
  value: Scalars['String']['output'];
};

export type SettingsDownloadConversionHeaderTypeInput = {
  name: Scalars['String']['input'];
  value: Scalars['String']['input'];
};

export type SettingsDownloadConversionType = SettingsDownloadConversion & {
  callTimeout: Maybe<Scalars['Duration']['output']>;
  compressionLevel: Maybe<Scalars['Float']['output']>;
  connectTimeout: Maybe<Scalars['Duration']['output']>;
  headers: Maybe<Array<SettingsDownloadConversionHeaderType>>;
  mimeType: Scalars['String']['output'];
  target: Scalars['String']['output'];
};

export type SettingsDownloadConversionTypeInput = {
  callTimeout?: InputMaybe<Scalars['Duration']['input']>;
  compressionLevel?: InputMaybe<Scalars['Float']['input']>;
  connectTimeout?: InputMaybe<Scalars['Duration']['input']>;
  headers?: InputMaybe<Array<SettingsDownloadConversionHeaderTypeInput>>;
  mimeType: Scalars['String']['input'];
  target: Scalars['String']['input'];
};

export type SettingsType = Settings & {
  authMode: AuthMode;
  authPassword: Scalars['String']['output'];
  authUsername: Scalars['String']['output'];
  autoBackupIncludeCategories: Scalars['Boolean']['output'];
  autoBackupIncludeChapters: Scalars['Boolean']['output'];
  autoBackupIncludeClientData: Scalars['Boolean']['output'];
  autoBackupIncludeHistory: Scalars['Boolean']['output'];
  autoBackupIncludeManga: Scalars['Boolean']['output'];
  autoBackupIncludeServerSettings: Scalars['Boolean']['output'];
  autoBackupIncludeTracking: Scalars['Boolean']['output'];
  /** @deprecated Replaced with autoDownloadNewChaptersLimit, replace with autoDownloadNewChaptersLimit */
  autoDownloadAheadLimit: Scalars['Int']['output'];
  autoDownloadIgnoreReUploads: Scalars['Boolean']['output'];
  autoDownloadNewChapters: Scalars['Boolean']['output'];
  autoDownloadNewChaptersLimit: Scalars['Int']['output'];
  backupInterval: Scalars['Int']['output'];
  backupPath: Scalars['String']['output'];
  backupTTL: Scalars['Int']['output'];
  backupTime: Scalars['String']['output'];
  /** @deprecated Removed - prefer authMode, replace with authMode */
  basicAuthEnabled: Scalars['Boolean']['output'];
  /** @deprecated Removed - prefer authPassword, replace with authPassword */
  basicAuthPassword: Scalars['String']['output'];
  /** @deprecated Removed - prefer authUsername, replace with authUsername */
  basicAuthUsername: Scalars['String']['output'];
  databasePassword: Scalars['String']['output'];
  databaseType: DatabaseType;
  databaseUrl: Scalars['String']['output'];
  databaseUsername: Scalars['String']['output'];
  debugLogsEnabled: Scalars['Boolean']['output'];
  downloadAsCbz: Scalars['Boolean']['output'];
  downloadConversions: Array<SettingsDownloadConversionType>;
  downloadsPath: Scalars['String']['output'];
  electronPath: Scalars['String']['output'];
  excludeCompleted: Scalars['Boolean']['output'];
  excludeEntryWithUnreadChapters: Scalars['Boolean']['output'];
  excludeNotStarted: Scalars['Boolean']['output'];
  excludeUnreadChapters: Scalars['Boolean']['output'];
  /** @deprecated Replaced with addExtensionStore and removeExtensionStore mutations, replace with extensionStores */
  extensionRepos: Array<Scalars['String']['output']>;
  flareSolverrAsResponseFallback: Scalars['Boolean']['output'];
  flareSolverrEnabled: Scalars['Boolean']['output'];
  flareSolverrSessionName: Scalars['String']['output'];
  flareSolverrSessionTtl: Scalars['Int']['output'];
  flareSolverrTimeout: Scalars['Int']['output'];
  flareSolverrUrl: Scalars['String']['output'];
  globalUpdateInterval: Scalars['Float']['output'];
  /** @deprecated Removed - does not do anything */
  gqlDebugLogsEnabled: Scalars['Boolean']['output'];
  initialOpenInBrowserEnabled: Scalars['Boolean']['output'];
  ip: Scalars['String']['output'];
  jwtAudience: Scalars['String']['output'];
  jwtRefreshExpiry: Scalars['Duration']['output'];
  jwtTokenExpiry: Scalars['Duration']['output'];
  kcefEnabled: Scalars['Boolean']['output'];
  koreaderSyncChecksumMethod: KoreaderSyncChecksumMethod;
  /** @deprecated Moved to preference store. Is supposed to be random and gets auto generated, replace with MOVE TO PREFERENCES */
  koreaderSyncDeviceId: Scalars['String']['output'];
  koreaderSyncPercentageTolerance: Scalars['Float']['output'];
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncServerUrl: Scalars['String']['output'];
  /** @deprecated Replaced with koreaderSyncStrategyForward and koreaderSyncStrategyBackward, replace with koreaderSyncStrategyForward, koreaderSyncStrategyBackward */
  koreaderSyncStrategy: KoreaderSyncLegacyStrategy;
  koreaderSyncStrategyBackward: KoreaderSyncConflictStrategy;
  koreaderSyncStrategyForward: KoreaderSyncConflictStrategy;
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUserkey: Scalars['String']['output'];
  /** @deprecated Moved to preference store. User is supposed to use a login/logout mutation, replace with MOVE TO PREFERENCES */
  koreaderSyncUsername: Scalars['String']['output'];
  localSourcePath: Scalars['String']['output'];
  maxLogFileSize: Scalars['String']['output'];
  maxLogFiles: Scalars['Int']['output'];
  maxLogFolderSize: Scalars['String']['output'];
  maxSourcesInParallel: Scalars['Int']['output'];
  opdsCbzMimetype: CbzMediaType;
  opdsChapterSortOrder: SortOrder;
  opdsEnablePageReadProgress: Scalars['Boolean']['output'];
  opdsItemsPerPage: Scalars['Int']['output'];
  opdsMarkAsReadOnDownload: Scalars['Boolean']['output'];
  opdsShowOnlyDownloadedChapters: Scalars['Boolean']['output'];
  opdsShowOnlyUnreadChapters: Scalars['Boolean']['output'];
  opdsSkipChapterMetadataFeed: Scalars['Boolean']['output'];
  opdsUseBinaryFileSizes: Scalars['Boolean']['output'];
  port: Scalars['Int']['output'];
  serveConversions: Array<SettingsDownloadConversionType>;
  socksProxyEnabled: Scalars['Boolean']['output'];
  socksProxyHost: Scalars['String']['output'];
  socksProxyPassword: Scalars['String']['output'];
  socksProxyPort: Scalars['String']['output'];
  socksProxyUsername: Scalars['String']['output'];
  socksProxyVersion: Scalars['Int']['output'];
  syncDataCategories: Scalars['Boolean']['output'];
  syncDataChapters: Scalars['Boolean']['output'];
  syncDataHistory: Scalars['Boolean']['output'];
  syncDataManga: Scalars['Boolean']['output'];
  syncDataTracking: Scalars['Boolean']['output'];
  syncInterval: Scalars['Duration']['output'];
  syncYomiApiKey: Scalars['String']['output'];
  syncYomiEnabled: Scalars['Boolean']['output'];
  syncYomiHost: Scalars['String']['output'];
  systemTrayEnabled: Scalars['Boolean']['output'];
  updateMangas: Scalars['Boolean']['output'];
  useHikariConnectionPool: Scalars['Boolean']['output'];
  webUIChannel: WebUiChannel;
  webUIFlavor: WebUiFlavor;
  webUIInterface: WebUiInterface;
  webUIUpdateCheckInterval: Scalars['Float']['output'];
};

export type SortFilter = {
  default: Maybe<SortSelection>;
  name: Scalars['String']['output'];
  values: Array<Scalars['String']['output']>;
};

export enum SortOrder {
  Asc = 'ASC',
  AscNullsFirst = 'ASC_NULLS_FIRST',
  AscNullsLast = 'ASC_NULLS_LAST',
  Desc = 'DESC',
  DescNullsFirst = 'DESC_NULLS_FIRST',
  DescNullsLast = 'DESC_NULLS_LAST'
}

export type SortSelection = {
  ascending: Scalars['Boolean']['output'];
  index: Scalars['Int']['output'];
};

export type SortSelectionInput = {
  ascending: Scalars['Boolean']['input'];
  index: Scalars['Int']['input'];
};

export type SourceConditionInput = {
  contentWarning?: InputMaybe<ContentWarning>;
  id?: InputMaybe<Scalars['LongString']['input']>;
  lang?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type SourceEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: SourceType;
};

export type SourceFilterInput = {
  and?: InputMaybe<Array<SourceFilterInput>>;
  contentWarning?: InputMaybe<ContentWarningFilterInput>;
  id?: InputMaybe<LongFilterInput>;
  lang?: InputMaybe<StringFilterInput>;
  name?: InputMaybe<StringFilterInput>;
  not?: InputMaybe<SourceFilterInput>;
  or?: InputMaybe<Array<SourceFilterInput>>;
};

export type SourceMetaType = MetaType & {
  key: Scalars['String']['output'];
  source: SourceType;
  sourceId: Scalars['LongString']['output'];
  value: Scalars['String']['output'];
};

export type SourceMetaTypeInput = {
  key: Scalars['String']['input'];
  sourceId: Scalars['LongString']['input'];
  value: Scalars['String']['input'];
};

export type SourceNodeList = NodeList & {
  edges: Array<SourceEdge>;
  nodes: Array<SourceType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum SourceOrderBy {
  Id = 'ID',
  Lang = 'LANG',
  Name = 'NAME'
}

export type SourceOrderInput = {
  by: SourceOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type SourcePreferenceChangeInput = {
  checkBoxState?: InputMaybe<Scalars['Boolean']['input']>;
  editTextState?: InputMaybe<Scalars['String']['input']>;
  listState?: InputMaybe<Scalars['String']['input']>;
  multiSelectState?: InputMaybe<Array<Scalars['String']['input']>>;
  position: Scalars['Int']['input'];
  switchState?: InputMaybe<Scalars['Boolean']['input']>;
};

export type SourceType = {
  /** @deprecated , replace with homeUrl */
  baseUrl: Maybe<Scalars['String']['output']>;
  contentWarning: ContentWarning;
  displayName: Scalars['String']['output'];
  extension: ExtensionType;
  filters: Array<Filter>;
  homeUrl: Maybe<Scalars['String']['output']>;
  iconUrl: Scalars['String']['output'];
  id: Scalars['LongString']['output'];
  isConfigurable: Scalars['Boolean']['output'];
  /** @deprecated , replace with contentWarning */
  isNsfw: Scalars['Boolean']['output'];
  lang: Scalars['String']['output'];
  manga: MangaNodeList;
  meta: Array<SourceMetaType>;
  name: Scalars['String']['output'];
  preferences: Array<Preference>;
  supportsLatest: Scalars['Boolean']['output'];
};

export type StartDownloaderInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartDownloaderPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type StartSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartSyncPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  result: StartSyncResult;
};

export enum StartSyncResult {
  Success = 'SUCCESS',
  SyncDisabled = 'SYNC_DISABLED',
  SyncInProgress = 'SYNC_IN_PROGRESS'
}

export type StopDownloaderInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StopDownloaderPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  downloadStatus: DownloadStatus;
};

export type StringFilterInput = {
  distinctFrom?: InputMaybe<Scalars['String']['input']>;
  distinctFromAll?: InputMaybe<Array<Scalars['String']['input']>>;
  distinctFromAny?: InputMaybe<Array<Scalars['String']['input']>>;
  distinctFromInsensitive?: InputMaybe<Scalars['String']['input']>;
  distinctFromInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  distinctFromInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  endsWith?: InputMaybe<Scalars['String']['input']>;
  endsWithAll?: InputMaybe<Array<Scalars['String']['input']>>;
  endsWithAny?: InputMaybe<Array<Scalars['String']['input']>>;
  endsWithInsensitive?: InputMaybe<Scalars['String']['input']>;
  endsWithInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  endsWithInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  equalTo?: InputMaybe<Scalars['String']['input']>;
  greaterThan?: InputMaybe<Scalars['String']['input']>;
  greaterThanInsensitive?: InputMaybe<Scalars['String']['input']>;
  greaterThanOrEqualTo?: InputMaybe<Scalars['String']['input']>;
  greaterThanOrEqualToInsensitive?: InputMaybe<Scalars['String']['input']>;
  in?: InputMaybe<Array<Scalars['String']['input']>>;
  inInsensitive?: InputMaybe<Array<Scalars['String']['input']>>;
  includes?: InputMaybe<Scalars['String']['input']>;
  includesAll?: InputMaybe<Array<Scalars['String']['input']>>;
  includesAny?: InputMaybe<Array<Scalars['String']['input']>>;
  includesInsensitive?: InputMaybe<Scalars['String']['input']>;
  includesInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  includesInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  isNull?: InputMaybe<Scalars['Boolean']['input']>;
  lessThan?: InputMaybe<Scalars['String']['input']>;
  lessThanInsensitive?: InputMaybe<Scalars['String']['input']>;
  lessThanOrEqualTo?: InputMaybe<Scalars['String']['input']>;
  lessThanOrEqualToInsensitive?: InputMaybe<Scalars['String']['input']>;
  like?: InputMaybe<Scalars['String']['input']>;
  likeAll?: InputMaybe<Array<Scalars['String']['input']>>;
  likeAny?: InputMaybe<Array<Scalars['String']['input']>>;
  likeInsensitive?: InputMaybe<Scalars['String']['input']>;
  likeInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  likeInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notDistinctFrom?: InputMaybe<Scalars['String']['input']>;
  notDistinctFromInsensitive?: InputMaybe<Scalars['String']['input']>;
  notEndsWith?: InputMaybe<Scalars['String']['input']>;
  notEndsWithAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notEndsWithAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notEndsWithInsensitive?: InputMaybe<Scalars['String']['input']>;
  notEndsWithInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notEndsWithInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notEqualTo?: InputMaybe<Scalars['String']['input']>;
  notEqualToAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notEqualToAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notIn?: InputMaybe<Array<Scalars['String']['input']>>;
  notInInsensitive?: InputMaybe<Array<Scalars['String']['input']>>;
  notIncludes?: InputMaybe<Scalars['String']['input']>;
  notIncludesAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notIncludesAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notIncludesInsensitive?: InputMaybe<Scalars['String']['input']>;
  notIncludesInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notIncludesInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notLike?: InputMaybe<Scalars['String']['input']>;
  notLikeAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notLikeAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notLikeInsensitive?: InputMaybe<Scalars['String']['input']>;
  notLikeInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notLikeInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notStartsWith?: InputMaybe<Scalars['String']['input']>;
  notStartsWithAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notStartsWithAny?: InputMaybe<Array<Scalars['String']['input']>>;
  notStartsWithInsensitive?: InputMaybe<Scalars['String']['input']>;
  notStartsWithInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  notStartsWithInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
  startsWith?: InputMaybe<Scalars['String']['input']>;
  startsWithAll?: InputMaybe<Array<Scalars['String']['input']>>;
  startsWithAny?: InputMaybe<Array<Scalars['String']['input']>>;
  startsWithInsensitive?: InputMaybe<Scalars['String']['input']>;
  startsWithInsensitiveAll?: InputMaybe<Array<Scalars['String']['input']>>;
  startsWithInsensitiveAny?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type Subscription = {
  /** @deprecated Replaced with downloadStatusChanged, replace with downloadStatusChanged(input) */
  downloadChanged: DownloadStatus;
  downloadStatusChanged: DownloadUpdates;
  libraryUpdateStatusChanged: UpdaterUpdates;
  syncStatusChanged: SyncStatus;
  /** @deprecated Replaced with updates, replace with updates(input) */
  updateStatusChanged: UpdateStatus;
  webUIUpdateStatusChange: WebUiUpdateStatus;
};


export type SubscriptionDownloadStatusChangedArgs = {
  input: DownloadChangedInput;
};


export type SubscriptionLibraryUpdateStatusChangedArgs = {
  input: LibraryUpdateStatusChangedInput;
};

export type SwitchPreference = {
  currentValue: Maybe<Scalars['Boolean']['output']>;
  default: Scalars['Boolean']['output'];
  enabled: Scalars['Boolean']['output'];
  key: Maybe<Scalars['String']['output']>;
  summary: Maybe<Scalars['String']['output']>;
  title: Maybe<Scalars['String']['output']>;
  visible: Scalars['Boolean']['output'];
};

export type SyncConflictInfoType = {
  deviceName: Scalars['String']['output'];
  remotePage: Scalars['Int']['output'];
};

export enum SyncState {
  CreatingBackup = 'CREATING_BACKUP',
  Downloading = 'DOWNLOADING',
  Error = 'ERROR',
  Merging = 'MERGING',
  Restoring = 'RESTORING',
  Started = 'STARTED',
  Success = 'SUCCESS',
  Uploading = 'UPLOADING'
}

export type SyncStatus = {
  backupRestoreId: Maybe<Scalars['String']['output']>;
  endDate: Maybe<Scalars['LongString']['output']>;
  errorMessage: Maybe<Scalars['String']['output']>;
  startDate: Scalars['LongString']['output'];
  state: SyncState;
};

export type TextFilter = {
  default: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

export type TrackProgressInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  mangaId: Scalars['Int']['input'];
};

export type TrackProgressPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecords: Array<TrackRecordType>;
};

export type TrackRecordConditionInput = {
  finishDate?: InputMaybe<Scalars['LongString']['input']>;
  id?: InputMaybe<Scalars['Int']['input']>;
  lastChapterRead?: InputMaybe<Scalars['Float']['input']>;
  libraryId?: InputMaybe<Scalars['LongString']['input']>;
  mangaId?: InputMaybe<Scalars['Int']['input']>;
  private?: InputMaybe<Scalars['Boolean']['input']>;
  remoteId?: InputMaybe<Scalars['LongString']['input']>;
  remoteUrl?: InputMaybe<Scalars['String']['input']>;
  score?: InputMaybe<Scalars['Float']['input']>;
  startDate?: InputMaybe<Scalars['LongString']['input']>;
  status?: InputMaybe<Scalars['Int']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
  totalChapters?: InputMaybe<Scalars['Int']['input']>;
  trackerId?: InputMaybe<Scalars['Int']['input']>;
};

export type TrackRecordEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: TrackRecordType;
};

export type TrackRecordFilterInput = {
  and?: InputMaybe<Array<TrackRecordFilterInput>>;
  finishDate?: InputMaybe<LongFilterInput>;
  id?: InputMaybe<IntFilterInput>;
  lastChapterRead?: InputMaybe<DoubleFilterInput>;
  libraryId?: InputMaybe<LongFilterInput>;
  mangaId?: InputMaybe<IntFilterInput>;
  not?: InputMaybe<TrackRecordFilterInput>;
  or?: InputMaybe<Array<TrackRecordFilterInput>>;
  private?: InputMaybe<BooleanFilterInput>;
  remoteId?: InputMaybe<LongFilterInput>;
  remoteUrl?: InputMaybe<StringFilterInput>;
  score?: InputMaybe<DoubleFilterInput>;
  startDate?: InputMaybe<LongFilterInput>;
  status?: InputMaybe<IntFilterInput>;
  title?: InputMaybe<StringFilterInput>;
  totalChapters?: InputMaybe<IntFilterInput>;
  trackerId?: InputMaybe<IntFilterInput>;
};

export type TrackRecordNodeList = NodeList & {
  edges: Array<TrackRecordEdge>;
  nodes: Array<TrackRecordType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum TrackRecordOrderBy {
  FinishDate = 'FINISH_DATE',
  Id = 'ID',
  LastChapterRead = 'LAST_CHAPTER_READ',
  MangaId = 'MANGA_ID',
  Private = 'PRIVATE',
  RemoteId = 'REMOTE_ID',
  Score = 'SCORE',
  StartDate = 'START_DATE',
  Title = 'TITLE',
  TotalChapters = 'TOTAL_CHAPTERS',
  TrackerId = 'TRACKER_ID'
}

export type TrackRecordOrderInput = {
  by: TrackRecordOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type TrackRecordType = {
  displayScore: Scalars['String']['output'];
  finishDate: Scalars['LongString']['output'];
  id: Scalars['Int']['output'];
  lastChapterRead: Scalars['Float']['output'];
  libraryId: Maybe<Scalars['LongString']['output']>;
  manga: MangaType;
  mangaId: Scalars['Int']['output'];
  private: Scalars['Boolean']['output'];
  remoteId: Scalars['LongString']['output'];
  remoteUrl: Scalars['String']['output'];
  score: Scalars['Float']['output'];
  startDate: Scalars['LongString']['output'];
  status: Scalars['Int']['output'];
  title: Scalars['String']['output'];
  totalChapters: Scalars['Int']['output'];
  tracker: TrackerType;
  trackerId: Scalars['Int']['output'];
};

export type TrackSearchType = {
  coverUrl: Scalars['String']['output'];
  displayScore: Scalars['String']['output'];
  finishedReadingDate: Scalars['LongString']['output'];
  id: Scalars['Int']['output'];
  lastChapterRead: Scalars['Float']['output'];
  libraryId: Maybe<Scalars['LongString']['output']>;
  private: Scalars['Boolean']['output'];
  publishingStatus: Scalars['String']['output'];
  publishingType: Scalars['String']['output'];
  remoteId: Scalars['LongString']['output'];
  score: Scalars['Float']['output'];
  startDate: Scalars['String']['output'];
  startedReadingDate: Scalars['LongString']['output'];
  status: Scalars['Int']['output'];
  summary: Scalars['String']['output'];
  title: Scalars['String']['output'];
  totalChapters: Scalars['Int']['output'];
  tracker: TrackerType;
  trackerId: Scalars['Int']['output'];
  trackingUrl: Scalars['String']['output'];
};

export type TrackStatusType = {
  name: Scalars['String']['output'];
  value: Scalars['Int']['output'];
};

export type TrackerConditionInput = {
  icon?: InputMaybe<Scalars['String']['input']>;
  id?: InputMaybe<Scalars['Int']['input']>;
  isLoggedIn?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type TrackerEdge = Edge & {
  cursor: Scalars['Cursor']['output'];
  node: TrackerType;
};

export type TrackerNodeList = NodeList & {
  edges: Array<TrackerEdge>;
  nodes: Array<TrackerType>;
  pageInfo: PageInfo;
  totalCount: Scalars['Int']['output'];
};

export enum TrackerOrderBy {
  Id = 'ID',
  IsLoggedIn = 'IS_LOGGED_IN',
  Name = 'NAME'
}

export type TrackerOrderInput = {
  by: TrackerOrderBy;
  byType?: InputMaybe<SortOrder>;
};

export type TrackerType = {
  authUrl: Maybe<Scalars['String']['output']>;
  icon: Scalars['String']['output'];
  id: Scalars['Int']['output'];
  isLoggedIn: Scalars['Boolean']['output'];
  isTokenExpired: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  scores: Array<Scalars['String']['output']>;
  statuses: Array<TrackStatusType>;
  supportsPrivateTracking: Scalars['Boolean']['output'];
  supportsReadingDates: Scalars['Boolean']['output'];
  supportsTrackDeletion: Scalars['Boolean']['output'];
  trackRecords: TrackRecordNodeList;
};

export enum TriState {
  Exclude = 'EXCLUDE',
  Ignore = 'IGNORE',
  Include = 'INCLUDE'
}

export type TriStateFilter = {
  default: TriState;
  name: Scalars['String']['output'];
};

export type UnbindTrackInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** This will only work if the tracker of the track record supports deleting tracks */
  deleteRemoteTrack?: InputMaybe<Scalars['Boolean']['input']>;
  recordId: Scalars['Int']['input'];
};

export type UnbindTrackPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecord: Maybe<TrackRecordType>;
};

export type UpdateCategoriesInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
  patch: UpdateCategoryPatchInput;
};

export type UpdateCategoriesPayload = {
  categories: Array<CategoryType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type UpdateCategoryInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
  patch: UpdateCategoryPatchInput;
};

export type UpdateCategoryMangaInput = {
  categories: Array<Scalars['Int']['input']>;
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCategoryMangaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  updateStatus: UpdateStatus;
};

export type UpdateCategoryOrderInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
  position: Scalars['Int']['input'];
};

export type UpdateCategoryOrderPayload = {
  categories: Array<CategoryType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type UpdateCategoryPatchInput = {
  default?: InputMaybe<Scalars['Boolean']['input']>;
  includeInDownload?: InputMaybe<IncludeOrExclude>;
  includeInUpdate?: InputMaybe<IncludeOrExclude>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateCategoryPayload = {
  category: CategoryType;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type UpdateChapterInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
  patch: UpdateChapterPatchInput;
};

export type UpdateChapterPatchInput = {
  isBookmarked?: InputMaybe<Scalars['Boolean']['input']>;
  isRead?: InputMaybe<Scalars['Boolean']['input']>;
  lastPageRead?: InputMaybe<Scalars['Int']['input']>;
};

export type UpdateChapterPayload = {
  chapter: ChapterType;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type UpdateChaptersInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
  patch: UpdateChapterPatchInput;
};

export type UpdateChaptersPayload = {
  chapters: Array<ChapterType>;
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export type UpdateExtensionInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['String']['input'];
  patch: UpdateExtensionPatchInput;
};

export type UpdateExtensionPatchInput = {
  install?: InputMaybe<Scalars['Boolean']['input']>;
  uninstall?: InputMaybe<Scalars['Boolean']['input']>;
  update?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateExtensionPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extension: Maybe<ExtensionType>;
};

export type UpdateExtensionsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['String']['input']>;
  patch: UpdateExtensionPatchInput;
};

export type UpdateExtensionsPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  extensions: Array<ExtensionType>;
};

export type UpdateLibraryInput = {
  categories?: InputMaybe<Array<Scalars['Int']['input']>>;
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateLibraryMangaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateLibraryMangaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  updateStatus: UpdateStatus;
};

export type UpdateLibraryPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  updateStatus: LibraryUpdateStatus;
};

export type UpdateMangaCategoriesInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
  patch: UpdateMangaCategoriesPatchInput;
};

export type UpdateMangaCategoriesPatchInput = {
  addToCategories?: InputMaybe<Array<Scalars['Int']['input']>>;
  clearCategories?: InputMaybe<Scalars['Boolean']['input']>;
  removeFromCategories?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type UpdateMangaCategoriesPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  manga: MangaType;
};

export type UpdateMangaInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['Int']['input'];
  patch: UpdateMangaPatchInput;
};

export type UpdateMangaPatchInput = {
  inLibrary?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateMangaPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  manga: MangaType;
};

export type UpdateMangasCategoriesInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
  patch: UpdateMangaCategoriesPatchInput;
};

export type UpdateMangasCategoriesPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  mangas: Array<MangaType>;
};

export type UpdateMangasInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  ids: Array<Scalars['Int']['input']>;
  patch: UpdateMangaPatchInput;
};

export type UpdateMangasPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  mangas: Array<MangaType>;
};

export type UpdateSourcePreferenceInput = {
  change: SourcePreferenceChangeInput;
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  source: Scalars['LongString']['input'];
};

export type UpdateSourcePreferencePayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  preferences: Array<Preference>;
  source: SourceType;
};

export enum UpdateState {
  Downloading = 'DOWNLOADING',
  Error = 'ERROR',
  Finished = 'FINISHED',
  Idle = 'IDLE'
}

export type UpdateStatus = {
  completeJobs: UpdateStatusType;
  failedJobs: UpdateStatusType;
  isRunning: Scalars['Boolean']['output'];
  pendingJobs: UpdateStatusType;
  runningJobs: UpdateStatusType;
  skippedCategories: UpdateStatusCategoryType;
  skippedJobs: UpdateStatusType;
  updatingCategories: UpdateStatusCategoryType;
};

export type UpdateStatusCategoryType = {
  categories: CategoryNodeList;
};

export type UpdateStatusType = {
  mangas: MangaNodeList;
};

export type UpdateStopInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateStopPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
};

export enum UpdateStrategy {
  AlwaysUpdate = 'ALWAYS_UPDATE',
  OnlyFetchOnce = 'ONLY_FETCH_ONCE'
}

export type UpdateTrackInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** This will only work if the tracker of the track record supports reading dates */
  finishDate?: InputMaybe<Scalars['LongString']['input']>;
  lastChapterRead?: InputMaybe<Scalars['Float']['input']>;
  /** This will only work if the tracker of the track record supports private tracking */
  private?: InputMaybe<Scalars['Boolean']['input']>;
  recordId: Scalars['Int']['input'];
  scoreString?: InputMaybe<Scalars['String']['input']>;
  /** This will only work if the tracker of the track record supports reading dates */
  startDate?: InputMaybe<Scalars['LongString']['input']>;
  status?: InputMaybe<Scalars['Int']['input']>;
};

export type UpdateTrackPayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  trackRecord: Maybe<TrackRecordType>;
};

export type UpdaterJobsInfoType = {
  finishedJobs: Scalars['Int']['output'];
  isRunning: Scalars['Boolean']['output'];
  skippedCategoriesCount: Scalars['Int']['output'];
  skippedMangasCount: Scalars['Int']['output'];
  totalJobs: Scalars['Int']['output'];
};

export type UpdaterUpdates = {
  categoryUpdates: Array<CategoryUpdateType>;
  /** The current update status at the time of sending the initial message. Is null for all following messages */
  initial: Maybe<LibraryUpdateStatus>;
  jobsInfo: UpdaterJobsInfoType;
  mangaUpdates: Array<MangaUpdateType>;
  /** Indicates whether updates have been omitted based on the "maxUpdates" subscription variable. In case updates have been omitted, the "updateStatus" query should be re-fetched. */
  omittedUpdates: Scalars['Boolean']['output'];
};

export type ValidateBackupInput = {
  backup: Scalars['Upload']['input'];
};

export type ValidateBackupResult = {
  missingSources: Array<ValidateBackupSource>;
  missingTrackers: Array<ValidateBackupTracker>;
};

export type ValidateBackupSource = {
  id: Scalars['LongString']['output'];
  name: Scalars['String']['output'];
};

export type ValidateBackupTracker = {
  name: Scalars['String']['output'];
};

export enum WebUiChannel {
  Bundled = 'BUNDLED',
  Preview = 'PREVIEW',
  Stable = 'STABLE'
}

export enum WebUiFlavor {
  Custom = 'CUSTOM',
  Vui = 'VUI',
  Webui = 'WEBUI'
}

export enum WebUiInterface {
  Browser = 'BROWSER',
  Electron = 'ELECTRON'
}

export type WebUiUpdateCheck = {
  channel: WebUiChannel;
  tag: Scalars['String']['output'];
  updateAvailable: Scalars['Boolean']['output'];
};

export type WebUiUpdateInfo = {
  channel: WebUiChannel;
  tag: Scalars['String']['output'];
};

export type WebUiUpdateInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type WebUiUpdatePayload = {
  clientMutationId: Maybe<Scalars['String']['output']>;
  updateStatus: WebUiUpdateStatus;
};

export type WebUiUpdateStatus = {
  info: WebUiUpdateInfo;
  progress: Scalars['Int']['output'];
  state: UpdateState;
};

export type CreateBackupMutationVariables = Exact<{ [key: string]: never; }>;


export type CreateBackupMutation = { createBackup: { url: string } };

export type ValidateBackupQueryVariables = Exact<{
  backup: Scalars['Upload']['input'];
}>;


export type ValidateBackupQuery = { validateBackup: { missingSources: Array<{ id: string, name: string }>, missingTrackers: Array<{ name: string }> } };

export type RestoreBackupMutationVariables = Exact<{
  backup: Scalars['Upload']['input'];
}>;


export type RestoreBackupMutation = { restoreBackup: { id: string } };

export type RestoreStatusQueryVariables = Exact<{
  id: Scalars['String']['input'];
}>;


export type RestoreStatusQuery = { restoreStatus: { state: BackupRestoreState, mangaProgress: number, totalManga: number } | null };

export type BookmarkedChaptersQueryVariables = Exact<{ [key: string]: never; }>;


export type BookmarkedChaptersQuery = { chapters: { nodes: Array<{ id: number, name: string, chapterNumber: number, uploadDate: string, isRead: boolean, isBookmarked: boolean, isDownloaded: boolean, lastPageRead: number, pageCount: number, sourceOrder: number, manga: { id: number, title: string, thumbnailUrl: string | null, inLibrary: boolean, source: { displayName: string } | null } }> } };

export type UpdateChaptersBookmarkMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
  isBookmarked: Scalars['Boolean']['input'];
}>;


export type UpdateChaptersBookmarkMutation = { updateChapters: { chapters: Array<{ id: number, isBookmarked: boolean }> } | null };

export type CategoriesQueryVariables = Exact<{ [key: string]: never; }>;


export type CategoriesQuery = { categories: { nodes: Array<{ id: number, name: string, order: number, default: boolean, mangas: { totalCount: number } }> } };

export type CreateCategoryMutationVariables = Exact<{
  name: Scalars['String']['input'];
}>;


export type CreateCategoryMutation = { createCategory: { category: { id: number, name: string } } | null };

export type UpdateCategoryMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  name: Scalars['String']['input'];
}>;


export type UpdateCategoryMutation = { updateCategory: { category: { id: number, name: string } } | null };

export type UpdateCategoryOrderMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  position: Scalars['Int']['input'];
}>;


export type UpdateCategoryOrderMutation = { updateCategoryOrder: { categories: Array<{ id: number, order: number }> } | null };

export type DeleteCategoryMutationVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type DeleteCategoryMutation = { deleteCategory: { category: { id: number } | null } | null };

export type UpdateMangaCategoriesMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  add?: InputMaybe<Array<Scalars['Int']['input']> | Scalars['Int']['input']>;
  remove?: InputMaybe<Array<Scalars['Int']['input']> | Scalars['Int']['input']>;
}>;


export type UpdateMangaCategoriesMutation = { updateMangaCategories: { manga: { id: number, categories: { nodes: Array<{ id: number }> } } } | null };

export type DownloadStatusQueryVariables = Exact<{ [key: string]: never; }>;


export type DownloadStatusQuery = { downloadStatus: { state: DownloaderState, queue: Array<{ position: number, progress: number, state: DownloadState, tries: number, chapter: { id: number, name: string, chapterNumber: number, mangaId: number }, manga: { id: number, title: string, thumbnailUrl: string | null } }> } };

export type DownloadStatusChangedSubscriptionVariables = Exact<{
  maxUpdates: Scalars['Int']['input'];
}>;


export type DownloadStatusChangedSubscription = { downloadStatusChanged: { state: DownloaderState, omittedUpdates: boolean, initial: Array<{ position: number, progress: number, state: DownloadState, tries: number, chapter: { id: number, name: string, chapterNumber: number, mangaId: number }, manga: { id: number, title: string, thumbnailUrl: string | null } }> | null, updates: Array<{ type: DownloadUpdateType, download: { position: number, progress: number, state: DownloadState, tries: number, chapter: { id: number, name: string, chapterNumber: number, mangaId: number }, manga: { id: number, title: string, thumbnailUrl: string | null } } }> } };

export type EnqueueDownloadsMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
}>;


export type EnqueueDownloadsMutation = { enqueueChapterDownloads: { downloadStatus: { state: DownloaderState } } | null };

export type DequeueDownloadsMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
}>;


export type DequeueDownloadsMutation = { dequeueChapterDownloads: { downloadStatus: { state: DownloaderState } } | null };

export type DeleteDownloadsMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
}>;


export type DeleteDownloadsMutation = { deleteDownloadedChapters: { chapters: Array<{ id: number, isDownloaded: boolean }> } | null };

export type StartDownloaderMutationVariables = Exact<{ [key: string]: never; }>;


export type StartDownloaderMutation = { startDownloader: { downloadStatus: { state: DownloaderState } } | null };

export type StopDownloaderMutationVariables = Exact<{ [key: string]: never; }>;


export type StopDownloaderMutation = { stopDownloader: { downloadStatus: { state: DownloaderState } } | null };

export type ClearDownloaderMutationVariables = Exact<{ [key: string]: never; }>;


export type ClearDownloaderMutation = { clearDownloader: { downloadStatus: { state: DownloaderState } } | null };

export type ExtensionStoresQueryVariables = Exact<{ [key: string]: never; }>;


export type ExtensionStoresQuery = { extensionStores: { nodes: Array<{ name: string, indexUrl: string, badgeLabel: string, isLegacy: boolean, contactWebsite: string }> } };

export type AddExtensionStoreMutationVariables = Exact<{
  indexUrl: Scalars['String']['input'];
}>;


export type AddExtensionStoreMutation = { addExtensionStore: { extensionStore: { name: string, indexUrl: string, badgeLabel: string } } | null };

export type RemoveExtensionStoreMutationVariables = Exact<{
  indexUrl: Scalars['String']['input'];
}>;


export type RemoveExtensionStoreMutation = { removeExtensionStore: { extensionStore: { indexUrl: string } | null } | null };

export type ExtensionsQueryVariables = Exact<{ [key: string]: never; }>;


export type ExtensionsQuery = { extensions: { nodes: Array<{ pkgName: string, name: string, lang: string, versionName: string, iconUrl: string, isInstalled: boolean, isObsolete: boolean, hasUpdate: boolean, contentWarning: ContentWarning, storeIndexUrl: string | null }> } };

export type FetchExtensionsMutationVariables = Exact<{ [key: string]: never; }>;


export type FetchExtensionsMutation = { fetchExtensions: { extensions: Array<{ pkgName: string }> } | null };

export type UpdateExtensionMutationVariables = Exact<{
  id: Scalars['String']['input'];
  install?: InputMaybe<Scalars['Boolean']['input']>;
  uninstall?: InputMaybe<Scalars['Boolean']['input']>;
  update?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type UpdateExtensionMutation = { updateExtension: { extension: { pkgName: string, isInstalled: boolean, hasUpdate: boolean, versionName: string } | null } | null };

export type LibraryQueryVariables = Exact<{ [key: string]: never; }>;


export type LibraryQuery = { mangas: { nodes: Array<{ id: number, title: string, thumbnailUrl: string | null, inLibraryAt: string, status: MangaStatus, unreadCount: number, downloadCount: number, bookmarkCount: number, sourceId: string, source: { id: string, displayName: string, lang: string } | null, categories: { nodes: Array<{ id: number }> }, chapters: { totalCount: number }, lastReadChapter: { id: number, name: string, isRead: boolean, lastPageRead: number, lastReadAt: string } | null }> } };

export type SetInLibraryMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  inLibrary: Scalars['Boolean']['input'];
}>;


export type SetInLibraryMutation = { updateManga: { manga: { id: number, inLibrary: boolean } } | null };

export type LibraryUpdateStatusQueryVariables = Exact<{ [key: string]: never; }>;


export type LibraryUpdateStatusQuery = { lastUpdateTimestamp: { timestamp: string }, libraryUpdateStatus: { jobsInfo: { isRunning: boolean, totalJobs: number, finishedJobs: number, skippedMangasCount: number, skippedCategoriesCount: number } } };

export type LibraryUpdateStatusChangedSubscriptionVariables = Exact<{
  maxUpdates: Scalars['Int']['input'];
}>;


export type LibraryUpdateStatusChangedSubscription = { libraryUpdateStatusChanged: { omittedUpdates: boolean, jobsInfo: { isRunning: boolean, totalJobs: number, finishedJobs: number, skippedMangasCount: number, skippedCategoriesCount: number }, mangaUpdates: Array<{ status: MangaJobStatus, manga: { id: number, title: string } }> } };

export type UpdateLibraryMutationVariables = Exact<{ [key: string]: never; }>;


export type UpdateLibraryMutation = { updateLibrary: { updateStatus: { jobsInfo: { isRunning: boolean, totalJobs: number, skippedMangasCount: number } } } | null };

export type StopUpdateMutationVariables = Exact<{ [key: string]: never; }>;


export type StopUpdateMutation = { updateStop: { clientMutationId: string | null } };

export type UpdateSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type UpdateSettingsQuery = { settings: { excludeUnreadChapters: boolean, excludeNotStarted: boolean, excludeCompleted: boolean } };

export type SetUpdateSettingsMutationVariables = Exact<{
  excludeUnreadChapters?: InputMaybe<Scalars['Boolean']['input']>;
  excludeNotStarted?: InputMaybe<Scalars['Boolean']['input']>;
  excludeCompleted?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type SetUpdateSettingsMutation = { setSettings: { settings: { excludeUnreadChapters: boolean, excludeNotStarted: boolean, excludeCompleted: boolean } } };

export type MangaDetailQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type MangaDetailQuery = { manga: { id: number, title: string, author: string | null, artist: string | null, description: string | null, genre: Array<string>, status: MangaStatus, thumbnailUrl: string | null, realUrl: string | null, inLibrary: boolean, initialized: boolean, chaptersLastFetchedAt: string | null, unreadCount: number, downloadCount: number, source: { id: string, displayName: string } | null, categories: { nodes: Array<{ id: number }> }, chapters: { nodes: Array<{ id: number, name: string, chapterNumber: number, scanlator: string | null, uploadDate: string, isRead: boolean, isBookmarked: boolean, isDownloaded: boolean, lastPageRead: number, pageCount: number, sourceOrder: number }> } } };

export type FetchMangaAndChaptersMutationVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type FetchMangaAndChaptersMutation = { fetchMangaAndChapters: { manga: { id: number, initialized: boolean, chaptersLastFetchedAt: string | null }, chapters: Array<{ id: number }> } | null };

export type UpdateChapterMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  isRead?: InputMaybe<Scalars['Boolean']['input']>;
  isBookmarked?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type UpdateChapterMutation = { updateChapter: { chapter: { id: number, isRead: boolean, isBookmarked: boolean, lastPageRead: number } } | null };

export type UpdateChaptersReadMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
  isRead: Scalars['Boolean']['input'];
}>;


export type UpdateChaptersReadMutation = { updateChapters: { chapters: Array<{ id: number, isRead: boolean }> } | null };

export type CopyReadChaptersMutationVariables = Exact<{
  ids: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
}>;


export type CopyReadChaptersMutation = { updateChapters: { chapters: Array<{ id: number, isRead: boolean }> } | null };

export type LibrarySourcesQueryVariables = Exact<{ [key: string]: never; }>;


export type LibrarySourcesQuery = { mangas: { nodes: Array<{ sourceId: string }> } };

export type FetchChapterPagesMutationVariables = Exact<{
  chapterId: Scalars['Int']['input'];
}>;


export type FetchChapterPagesMutation = { fetchChapterPages: { pages: Array<string>, chapter: { id: number, pageCount: number, lastPageRead: number } } | null };

export type ReaderChapterQueryVariables = Exact<{
  chapterId: Scalars['Int']['input'];
}>;


export type ReaderChapterQuery = { chapter: { id: number, name: string, chapterNumber: number, pageCount: number, lastPageRead: number, isRead: boolean, isBookmarked: boolean, mangaId: number, manga: { id: number, title: string, sourceId: string, chapters: { nodes: Array<{ id: number, name: string, chapterNumber: number, sourceOrder: number, isBookmarked: boolean }> } } } };

export type SaveProgressMutationVariables = Exact<{
  id: Scalars['Int']['input'];
  lastPageRead: Scalars['Int']['input'];
  isRead?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type SaveProgressMutation = { updateChapter: { chapter: { id: number, lastPageRead: number, isRead: boolean } } | null };

export type SourcesQueryVariables = Exact<{ [key: string]: never; }>;


export type SourcesQuery = { sources: { nodes: Array<{ id: string, name: string, displayName: string, lang: string, iconUrl: string, isNsfw: boolean, supportsLatest: boolean, extension: { pkgName: string } }> } };

export type SearchSourceMutationVariables = Exact<{
  source: Scalars['LongString']['input'];
  query: Scalars['String']['input'];
  page: Scalars['Int']['input'];
}>;


export type SearchSourceMutation = { fetchSourceManga: { hasNextPage: boolean, mangas: Array<{ id: number, title: string, thumbnailUrl: string | null, inLibrary: boolean, status: MangaStatus }> } | null };

export type PopularSourceMutationVariables = Exact<{
  source: Scalars['LongString']['input'];
  page: Scalars['Int']['input'];
}>;


export type PopularSourceMutation = { fetchSourceManga: { hasNextPage: boolean, mangas: Array<{ id: number, title: string, thumbnailUrl: string | null, inLibrary: boolean, status: MangaStatus }> } | null };

export type TrackersQueryVariables = Exact<{ [key: string]: never; }>;


export type TrackersQuery = { trackers: { nodes: Array<{ id: number, name: string, icon: string, isLoggedIn: boolean, isTokenExpired: boolean, supportsPrivateTracking: boolean, supportsReadingDates: boolean, supportsTrackDeletion: boolean, scores: Array<string>, statuses: Array<{ value: number, name: string }> }> } };

export type TrackerAuthUrlQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type TrackerAuthUrlQuery = { tracker: { id: number, authUrl: string | null } };

export type MangaTrackRecordsQueryVariables = Exact<{
  mangaId: Scalars['Int']['input'];
}>;


export type MangaTrackRecordsQuery = { trackRecords: { nodes: Array<{ id: number, mangaId: number, trackerId: number, remoteId: string, libraryId: string | null, title: string, lastChapterRead: number, totalChapters: number, status: number, score: number, displayScore: string, startDate: string, finishDate: string, private: boolean, remoteUrl: string }> } };

export type SearchTrackerQueryVariables = Exact<{
  trackerId: Scalars['Int']['input'];
  query: Scalars['String']['input'];
}>;


export type SearchTrackerQuery = { searchTracker: { trackSearches: Array<{ remoteId: string, title: string, publishingStatus: string, publishingType: string, startDate: string, summary: string, totalChapters: number, trackingUrl: string }> } };

export type LoginTrackerOAuthMutationVariables = Exact<{
  trackerId: Scalars['Int']['input'];
  callbackUrl: Scalars['String']['input'];
}>;


export type LoginTrackerOAuthMutation = { loginTrackerOAuth: { tracker: { id: number, isLoggedIn: boolean, isTokenExpired: boolean } } };

export type LoginTrackerCredentialsMutationVariables = Exact<{
  trackerId: Scalars['Int']['input'];
  username: Scalars['String']['input'];
  password: Scalars['String']['input'];
}>;


export type LoginTrackerCredentialsMutation = { loginTrackerCredentials: { tracker: { id: number, isLoggedIn: boolean, isTokenExpired: boolean } } };

export type LogoutTrackerMutationVariables = Exact<{
  trackerId: Scalars['Int']['input'];
}>;


export type LogoutTrackerMutation = { logoutTracker: { tracker: { id: number, isLoggedIn: boolean, isTokenExpired: boolean } } };

export type BindTrackMutationVariables = Exact<{
  mangaId: Scalars['Int']['input'];
  trackerId: Scalars['Int']['input'];
  remoteId: Scalars['LongString']['input'];
  private?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type BindTrackMutation = { bindTrack: { trackRecord: { id: number, mangaId: number, trackerId: number, remoteId: string, title: string, lastChapterRead: number, totalChapters: number, status: number, score: number, displayScore: string, startDate: string, finishDate: string, private: boolean, remoteUrl: string } } };

export type UpdateTrackMutationVariables = Exact<{
  recordId: Scalars['Int']['input'];
  status?: InputMaybe<Scalars['Int']['input']>;
  lastChapterRead?: InputMaybe<Scalars['Float']['input']>;
  scoreString?: InputMaybe<Scalars['String']['input']>;
  startDate?: InputMaybe<Scalars['LongString']['input']>;
  finishDate?: InputMaybe<Scalars['LongString']['input']>;
  private?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type UpdateTrackMutation = { updateTrack: { trackRecord: { id: number, lastChapterRead: number, totalChapters: number, status: number, score: number, displayScore: string, startDate: string, finishDate: string, private: boolean } | null } };

export type FetchTrackMutationVariables = Exact<{
  recordId: Scalars['Int']['input'];
}>;


export type FetchTrackMutation = { fetchTrack: { trackRecord: { id: number, lastChapterRead: number, totalChapters: number, status: number, score: number, displayScore: string, startDate: string, finishDate: string, private: boolean } } };

export type UnbindTrackMutationVariables = Exact<{
  recordId: Scalars['Int']['input'];
  deleteRemoteTrack?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type UnbindTrackMutation = { unbindTrack: { trackRecord: { id: number } | null } };

export type TrackProgressMutationVariables = Exact<{
  mangaId: Scalars['Int']['input'];
}>;


export type TrackProgressMutation = { trackProgress: { trackRecords: Array<{ id: number, lastChapterRead: number, status: number }> } | null };

export type UpdatesChaptersQueryVariables = Exact<{
  first: Scalars['Int']['input'];
  offset: Scalars['Int']['input'];
}>;


export type UpdatesChaptersQuery = { chapters: { totalCount: number, pageInfo: { hasNextPage: boolean }, nodes: Array<{ id: number, name: string, chapterNumber: number, uploadDate: string, fetchedAt: string, isRead: boolean, isDownloaded: boolean, lastPageRead: number, pageCount: number, scanlator: string | null, manga: { id: number, title: string, thumbnailUrl: string | null, inLibraryAt: string, source: { displayName: string } | null } }> } };

export type HistoryChaptersQueryVariables = Exact<{
  first: Scalars['Int']['input'];
  offset: Scalars['Int']['input'];
  after: Scalars['LongString']['input'];
}>;


export type HistoryChaptersQuery = { chapters: { totalCount: number, pageInfo: { hasNextPage: boolean }, nodes: Array<{ id: number, name: string, chapterNumber: number, lastReadAt: string, lastPageRead: number, pageCount: number, isRead: boolean, manga: { id: number, title: string, thumbnailUrl: string | null, source: { displayName: string } | null } }> } };
