import type { Dictionary } from './types'

/**
 * English.
 *
 * `Dictionary` requires every key of the base dictionary: a forgotten
 * translation breaks `npm run typecheck` instead of showing up as the wrong
 * language in production.
 */
export const en: Dictionary = {
  // --- navigation ----------------------------------------------------------
  'nav.library': 'Library',
  'nav.browse': 'Browse',
  'nav.downloads': 'Downloads',
  'nav.extensions': 'Extensions',
  'nav.language': 'Language',

  // --- startup -------------------------------------------------------------
  'gate.loading': 'Getting your library ready…',
  'gate.retry': 'Try again',
  'gate.error.bundle':
    'Suwayomi-Server bundle not found. Expected in resources/server/ (packaged) or ../server/ (development).',
  'gate.error.jvm': 'Could not start the JVM: {detail}',
  'gate.error.exit': 'The server stopped unexpectedly ({detail}).',
  'gate.error.timeout': 'The server did not respond within {detail}s.',
  'gate.error.unknown': 'Could not start the server.',

  // --- library -------------------------------------------------------------
  'library.title': 'Library',
  'library.count_one': '{n} title',
  'library.count_other': '{n} titles',
  'library.unread_one': '{n} unread',
  'library.unread_other': '{n} unread',
  'library.skipped': '· {n} skipped',
  'library.stop': 'Stop',
  'library.updatedAt': 'Updated {date}',
  'library.neverUpdated': 'Never updated',
  'library.offline': 'No live connection',
  'library.update': 'Update',
  'library.starting': 'Starting…',
  'library.loading': 'Loading library…',
  'library.empty.title': 'Your library is empty',
  'library.empty.body':
    'Find a title in Browse and add it here to keep track of new chapters.',
  'library.empty.action': 'Go to Browse',
  'library.nothingUpdated.excluded_one':
    'Nothing was updated: the filters excluded {n} title. Adjust them under Filters.',
  'library.nothingUpdated.excluded_other':
    'Nothing was updated: the filters excluded {n} titles. Adjust them under Filters.',
  'library.nothingUpdated.none':
    'Nothing was updated: no title matched the filters. Adjust them under Filters.',

  // --- cover grid ----------------------------------------------------------
  'grid.empty': 'Nothing here yet.',
  'grid.progress': '{read} of {total} chapters read',
  'grid.inLibrary': 'in library',

  // --- browse --------------------------------------------------------------
  'browse.title': 'Browse',
  'browse.placeholder': 'Search every source in this language… (empty = popular)',
  'browse.search': 'Search',
  'browse.progress': '{done}/{total} sources',
  'browse.results': '{withResults} of {total} with results',
  'browse.loadingSources': 'Loading sources…',
  'browse.noSources.title': 'No sources installed',
  'browse.noSources.body':
    'Sources come from extensions. Install one to start looking for titles.',
  'browse.noSources.action': 'View extensions',
  'browse.bySource': 'By source',
  'browse.together': 'Together',
  'browse.together.more_one': '+{n} other source',
  'browse.together.more_other': '+{n} other sources',
  'browse.together.empty': 'No results yet',
  'browse.together.emptyBody': 'No source in this language answered with titles.',

  // --- one source's row ----------------------------------------------------
  'source.searching': 'searching…',
  'source.failed': 'failed',
  'source.noResults': 'no results',
  'source.seeMore': 'See more →',

  // --- one source's catalog ------------------------------------------------
  'catalog.backToExtensions': 'Back to Extensions',
  'catalog.backToSearch': 'Back to global search',
  'catalog.source': 'Source',
  'catalog.placeholder': 'Search this source… (empty = popular)',
  'catalog.loading': 'Loading…',
  'catalog.empty.title': 'No results in this source',
  'catalog.empty.searched': 'Try another term, or clear the field to see popular titles.',
  'catalog.empty.popular': 'The source returned nothing. It may be down.',
  'catalog.loadingMore': 'Loading more…',
  'catalog.end': 'End of results.',

  // --- manga detail --------------------------------------------------------
  'manga.back': 'Back',
  'manga.loading': 'Loading…',
  'manga.notFound': 'Title not found.',
  'manga.unknownAuthor': 'Unknown author',
  'manga.read': 'read',
  'manga.downloaded': '{n} downloaded',
  'manga.continue': 'Continue',
  'manga.start': 'Start reading',
  'manga.inLibrary': 'In library',
  'manga.addToLibrary': 'Add to library',
  'manga.more': 'More',
  'manga.less': 'Less',
  'manga.chapters_one': '{n} chapter',
  'manga.chapters_other': '{n} chapters',
  'manga.fetching': 'Fetching from source…',

  // --- chapter list --------------------------------------------------------
  'chapters.empty': 'No chapters found.',
  'chapters.label': 'Ch. {n}',
  'chapters.page': '· p. {n}',
  'chapters.pageOf': '· p. {n}/{total}',
  'chapters.downloaded': 'downloaded',
  'chapters.cancelDownload': 'Cancel download',
  'chapters.deleteDownload': 'Delete download',
  'chapters.download': 'Download chapter',
  'chapters.markRead': 'Mark as read',
  'chapters.markUnread': 'Mark as unread',

  // --- downloads -----------------------------------------------------------
  'downloads.title': 'Downloads',
  'downloads.queued_one': '{n} queued',
  'downloads.queued_other': '{n} queued',
  'downloads.reconnecting': 'reconnecting…',
  'downloads.reconnectingHint': 'No live connection; progress may be out of date',
  'downloads.pause': 'Pause',
  'downloads.start': 'Start',
  'downloads.clear': 'Clear queue',
  'downloads.remove': 'Remove from queue',
  'downloads.empty.title': 'The queue is empty',
  'downloads.empty.body': "Download chapters from a title's page to read them offline.",
  'downloads.empty.action': 'Go to the library',
  'downloads.state.QUEUED': 'queued',
  'downloads.state.DOWNLOADING': 'downloading',
  'downloads.state.FINISHED': 'done',
  'downloads.state.ERROR': 'error',
  'downloads.tries': '· attempt {n}',

  // --- extensions ----------------------------------------------------------
  'ext.title': 'Extensions',
  'ext.searchPlaceholder': 'Search extensions…',
  'ext.allLanguages': 'All languages',
  'ext.sync': 'Sync with the repository',
  'ext.syncing': 'Syncing…',
  'ext.tab.installed': 'Installed ({n})',
  'ext.tab.updates': 'Updates ({n})',
  'ext.tab.available': 'Available ({n})',
  'ext.actionError': 'Could not finish that on {name}. {error}',
  'ext.actionRefused':
    'The server turned it down without saying why — the download may have failed, or the extension may have left the repository.',
  'ext.repoError': "Could not load the {name} repository's catalog: {error}",
  'ext.repoRetry': 'Try again',
  'ext.loadingCatalog': 'Loading catalog…',
  'ext.loading': 'Loading extensions…',
  'ext.empty.none': 'No extensions available',
  'ext.empty.noneBody':
    'Extensions come from the {name} repository. Use Sync to fetch them again.',
  'ext.empty.filtered': 'Nothing matches that filter',
  'ext.empty.filteredBody': 'Change the tab, the language or the search term.',
  'ext.empty.action': 'Sync',
  'ext.capped':
    'Showing {n} of {total}. Narrow the search or the language to see the rest.',
  'ext.footer': 'Extensions from the {name} repository',
  'ext.footerRegistering': ' · registering…',
  'ext.openCatalog': '· open catalog →',
  'ext.catalogs': '· {n} catalogs {arrow}',
  'ext.openCatalogHint': 'Open catalog',
  'ext.chooseLanguageHint': "Choose the catalog's language",
  'ext.obsolete': 'obsolete',
  'ext.adultContent': 'adult content',
  'ext.update': 'Update',
  'ext.install': 'Install',
  'ext.uninstall': 'Uninstall',

  // --- extension repositories ----------------------------------------------
  'ext.repositories.title': 'Extension repositories',
  'ext.repositories.help':
    'Add a trusted HTTPS repository index (index.pb or JSON). Installing a source grants its code access to that website.',
  'ext.repositories.url': 'Repository index URL',
  'ext.repositories.add': 'Add repository',
  'ext.repositories.adding': 'Adding…',
  'ext.repositories.duplicate': 'This repository is already registered.',
  'ext.repositories.rejected': 'The server did not register this repository.',
  'ext.repositories.default': 'Default',
  'ext.repositories.remove': 'Remove',
  'ext.repositories.confirmRemove':
    'Remove the {name} repository? Installed extensions will not be deleted.',
  'ext.repositories.invalid': 'Paste the full HTTPS URL of an index.pb, index.json or repo.json file.',

  // --- update filters ------------------------------------------------------
  'filters.button': 'Filters',
  'filters.buttonCount': 'Filters ({n})',
  'filters.title': 'Update filters',
  'filters.close': 'Close',
  'filters.intro': 'Titles matching any of these will not be updated.',
  'filters.unread': 'Skip with unread chapters',
  'filters.unreadHelp': 'Ignores titles that still have chapters pending.',
  'filters.notStarted': 'Skip not started',
  'filters.notStartedHelp': 'Ignores titles you have never opened.',
  'filters.completed': 'Skip completed',
  'filters.completedHelp': 'Ignores titles the source marks as finished.',
  'filters.allOn': 'With all three on, practically nothing gets updated.',

  // --- reader --------------------------------------------------------------
  'reader.exit': 'Leave reader',
  'reader.enterFullscreen': 'Full screen',
  'reader.exitFullscreen': 'Exit full screen (Esc)',
  'reader.loading': 'Loading…',
  'reader.noPages': 'No pages.',
  'reader.page': 'Page {n}',
  'reader.prevPage': 'Previous page',
  'reader.nextPage': 'Next page',
  'reader.prevChapter': '← Previous chapter',
  'reader.nextChapter': 'Next chapter →',
  'reader.mode.paged-rtl': 'Paged ←  (manga)',
  'reader.mode.paged-ltr': 'Paged  →',
  'reader.mode.continuous': 'Continuous ↓',
  'reader.mode.endless': 'Endless ↓',
  'reader.endless.region': 'Chapters in sequence',
  'reader.endless.next': 'NEXT CHAPTER',
  'reader.endless.emptyChapter': 'This chapter has no pages.',
  'reader.endless.loading': 'Preparing the next chapter…',
  'reader.endless.failed': 'Could not open the next chapter: {error}',
  'reader.endless.retry': 'Try again',
  'reader.endless.finished': 'You reached the latest available chapter.',
  'reader.image.retry': 'Retry page {n}',
  'reader.fit.width': 'Width',
  'reader.fit.height': 'Height',
  'lang.multi': 'Multi-language',
  'nav.settings': 'Preferences',
  'settings.checkUpdates': 'Tell me about new versions',
  'settings.checkUpdatesHint':
    'Asks GitHub once per launch what the newest release is. It is the only request Kagami makes outside its own server.',

  // --- categories ------------------------------------------------------------
  'categories.title': 'Categories',
  'categories.all': 'All',
  'categories.new': '+ New',
  'categories.newName': 'Category name',
  'categories.empty.title': 'Nothing in this category',
  'categories.empty.body': 'Open a title in your library to file it here.',
  'categories.view.grid': 'Grid',
  'categories.view.folders': 'Folders',
  'categories.uncategorized': 'Uncategorized',
  'categories.openFolder': 'Open folder →',

  // --- source migration -------------------------------------------------------
  'migration.open': 'Switch source…',
  'migration.hint': 'Looks for this title on the other installed sources in the same language. Pick an edition to see how many chapters pair up safely before copying.',
  'migration.find': 'Search other sources',
  'migration.searching': 'Searching…',
  'migration.cancel': 'Close',
  'migration.failedSources': '{n} sources did not respond.',
  'migration.noCandidates': 'No matching title found.',
  'migration.loading': 'Loading chapters…',
  'migration.missing': 'The chosen title could not be loaded.',
  'migration.matchCount': '{matches} of {total} chapters with progress pair up safely on this source.',
  'migration.copy': 'Add to library and copy progress',
  'migration.copying': 'Copying progress…',
  'migration.safe': 'The original stays in the library, untouched; remove it afterwards if you like. Chapters without a pair are skipped, and categories are copied.',

  // --- backup ----------------------------------------------------------------
  'backup.menu': 'Backup and restore…',
  'backup.menuHint': 'Export or restore the library as a .tachibk file, the same format Mihon and Suwayomi use.',
  'backup.title': 'Backup and restore',
  'backup.export': 'Export',
  'backup.exportHint': 'Titles, read chapters, categories, history and trackers. Server settings are left out.',
  'backup.exportAction': 'Save backup…',
  'backup.exporting': 'Preparing the backup…',
  'backup.exportFailed': 'Could not export: {error}',
  'backup.restore': 'Restore',
  'backup.restoreHint': 'A .tachibk from Kagami, Mihon or Suwayomi. The file is checked before anything changes.',
  'backup.invalidFile': 'Choose a .tachibk or .zip file of up to 128 MB.',
  'backup.checking': 'Checking the file…',
  'backup.checkFailed': 'The file could not be read: {error}',
  'backup.complete': 'Every source in this backup is installed.',
  'backup.missingSources': 'Sources still to install: {names}',
  'backup.missingTrackers': 'Trackers not logged in: {names}',
  'backup.restoreWarning': 'Restoring merges the backup into the current library and cannot be undone. If in doubt, export a backup first.',
  'backup.restoreAction': 'Restore this backup',
  'backup.starting': 'Starting…',
  'backup.restoring': 'Restoring… {done} of {total} titles',
  'backup.restored': 'Backup restored.',
  'backup.restoreFailed': 'The restore failed. {error}',
  'backup.close': 'Close',
  'update.title': 'A new version is available',
  'update.body': 'Kagami {latest} is out. You are on {current}.',
  'update.action': 'See what changed',
  'update.dismiss': 'Not now',
  'reader.fit.original': 'Original',
  'reader.zoomReset': 'Ctrl + mouse wheel zooms · click to reset to 100%',
  'reader.autoLongStrip':
    'Long-strip chapter detected: continuous, fitted to width. Changing this takes over.',
  'reader.maxWidth.natural': 'Never upscale',
  'reader.maxWidth.800': 'Max 800px',
  'reader.maxWidth.1000': 'Max 1000px',
  'reader.maxWidth.1200': 'Max 1200px',
  'reader.maxWidth.1400': 'Max 1400px',
  'reader.maxWidth.full': 'Full width',

  // --- publication status --------------------------------------------------
  'status.ONGOING': 'Ongoing',
  'status.COMPLETED': 'Completed',
  'status.LICENSED': 'Licensed',
  'status.PUBLISHING_FINISHED': 'Publishing finished',
  'status.CANCELLED': 'Cancelled',
  'status.ON_HIATUS': 'On hiatus',
  'status.UNKNOWN': 'Unknown',

  'error.unknown': 'Unknown failure',
}
