<template>
  <LayoutDefault>
    <div v-if="!scanStore.isLoading && scanStore.scan">
      <!-- Header -->
      <AppHeader>
        <div>
          <h1 class="text-3xl font-medium leading-6 text-gray-900">
            Ran {{ moment(scanStore.scan.created_at).fromNow() }} on {{ scanStore.scan.site.domain }}
          </h1>
          <p class="leading-6 text-gray-400 mt-2">Status: {{ scanStore.scan.status }}</p>
          <p v-if="followStopped" class="text-sm leading-6 text-gray-500">Stopped checking for updates. Reload to check again.</p>
        </div>
        <div class="flex items-center gap-x-3">
          <!-- Never for a failed or empty gated scan: the export would read as a clean report -->
          <AppButton v-if="authStore.user && canExport" @click="exportIssues" :loading="scanStore.isExporting">
            Export Report
          </AppButton>
          <AppButton :to="{ name: 'scans' }" variant="secondary">Back</AppButton>
        </div>
      </AppHeader>

      <!-- Import state: queued / running / failed / dropped, or a message from the last action -->
      <div
        v-if="importNotice"
        class="mb-6 rounded-md p-4 text-sm ring-1 ring-inset"
        :class="importNotice.tone === 'error'
          ? 'bg-red-50 text-red-800 ring-red-600/20'
          : 'bg-blue-50 text-blue-800 ring-blue-600/20'"
      >
        {{ importNotice.text }}
      </div>

      <div class="flex flex-row items-start gap-x-6">
        <!-- Conditional import button: never imported, failed, or a dropped import -->
        <AppButton v-if="canImport" @click="importDataset(scanStore.scan.id)" :loading="isImporting">
          {{ isReimport ? 'Re-import Results' : 'Import Results' }}
        </AppButton>
        
        <!-- Scanned pages -->
        <AppCard v-if="scanStore.scan.pages.length" class="mb-12 w-full">
          <h2 class="text-base font-medium leading-6 text-gray-900">Scanned {{ scanStore.scan.pages.length }} pages</h2>
          <table class="divide-y divide-gray-300 table-fixed">
            <thead>
              <tr>
                <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900">Total Pages with Violations</th>
                <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900">Total Pages with Warnings</th>
                <th scope="col" class="py-3.5 pl-4 pr-3 text-left text-sm font-medium text-gray-900 sm:pl-0">Avg Violations/Page</th>
                <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900">Avg Warnings/Page</th>
                
                
              </tr>
            </thead>  
            <tbody class="divide-y divide-gray-200">
              <tr>
                <td class="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{{ displayCount(scanStore.scan.violation_count_pages) }}</td>
                <td class="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{{ displayCount(scanStore.scan.warning_count_pages) }}</td>
                <td class="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-0">{{ displayAverage(avgViolationsPerPage) }}</td>
                <td class="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{{ displayAverage(avgWarningsPerPage) }}</td>
                
                
                
              </tr>
            </tbody>

          </table>

          <!-- What to do with the pages tagged "Metrifi Client: review first" -->
          <div v-if="reviewablePageCount" class="mt-6 rounded-md bg-yellow-50 p-4 ring-1 ring-inset ring-yellow-600/20">
            <div class="flex gap-x-3">
              <InformationCircleIcon class="h-5 w-5 flex-none text-yellow-600" aria-hidden="true"/>
              <div class="text-sm">
                <h3 class="font-medium text-yellow-900">
                  Start with the {{ reviewablePageCount }} page{{ reviewablePageCount === 1 ? '' : 's' }} tagged for client review
                </h3>
                <p class="mt-1 text-yellow-800">
                  These pages have heading, link, image, or table issues, which you can often resolve yourself by making changes in the CMS.
                </p>
              </div>
            </div>
          </div>

          <!-- Results the report doesn't count (#105). Only when every page was counted the new way:
               on an older or mixed scan, some pages' totals still include these rules. -->
          <div v-if="notCountedSummary" class="mt-6 rounded-md bg-gray-50 p-4 ring-1 ring-inset ring-gray-500/20">
            <div class="flex gap-x-3">
              <InformationCircleIcon class="h-5 w-5 flex-none text-gray-500" aria-hidden="true"/>
              <div class="text-sm">
                <h3 class="font-medium text-gray-900">
                  {{ notCountedSummary.pages }} page{{ notCountedSummary.pages === 1 ? ' has' : 's have' }} results not counted ({{ notCountedSummary.rules.join(', ') }})
                </h3>
                <p class="mt-1 text-gray-700">
                  They aren't in the totals. Open those pages (see the "Not counted" column) to check them by hand.
                </p>
              </div>
            </div>
          </div>

          <div class="mt-4 flow-root">
            <div class="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8 sm:px-6 lg:px-8">
              <div class="">
                <table class="min-w-full divide-y divide-gray-300 max-w-full">
                  <thead class="bg-blue-100">
                    <tr>
                      <th scope="col" class="py-3.5 pl-4 pr-3 text-left text-sm font-medium text-gray-900 ">Title</th>
                      <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900">Url</th>
                      <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900">Rule Results</th>
                      <th scope="col" class="px-3 py-3.5 text-left text-sm font-medium text-gray-900"></th>

                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-200">
                    <tr v-for="page in scanStore.scan.pages" :key="page.id" class="hover:bg-gray-50" :class="rowHighlight(page)">
                      <td class="py-4 pl-4 pr-3 text-sm font-medium text-gray-900 max-w-md">
                        <div class="truncate">{{ page.title }}</div>

                        <!-- Page has failing rules that are often editable in a CMS.
                             Flat dotted tag, not a filled chip: the row's buttons own that look.
                             White fill keeps it legible on the tinted rows. -->
                        <span
                          v-if="page.customer_reviewable"
                          title="This page has heading, link, image, or table issues, which are often editable in your CMS."
                          class="mt-1 inline-flex items-center gap-x-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-yellow-800 ring-1 ring-inset ring-yellow-700/40"
                        >
                          <svg class="h-1.5 w-1.5 fill-yellow-600" viewBox="0 0 6 6" aria-hidden="true"><circle cx="3" cy="3" r="3"/></svg>
                          <span><strong>Metrifi Client:</strong> review first</span>
                        </span>
                      </td>
                      <td class="whitespace-nowrap px-3 py-4 text-sm text-gray-500 truncate max-w-md">
                          <!-- <a :href="page.eval_url" target="_blank">{{ page.eval_url }}</a> -->
                      </td>
                      <td class="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                        <table>
                          <tr>
                            <th class="p-1 text-center text-sm font-medium text-gray-900">V</th>
                            <th class="p-1 text-center text-sm font-medium text-gray-900">W</th>
                            <th v-if="hasNotCountedColumn" class="p-1 text-center text-sm font-medium text-gray-500" title="Results not counted in this report's totals">Not counted</th>
                          </tr>
                          <tr>
                            <td class="p-1 pt-0 text-center text-sm font-medium text-gray-900">{{ page.violation_count }}</td>
                            <td class="p-1 pt-0 text-center text-sm font-medium text-gray-900">{{ page.warning_count }}</td>
                            <!-- Blank for pages imported before #105 (their totals still include these rules) -->
                            <td v-if="hasNotCountedColumn" class="p-1 pt-0 text-center text-sm text-gray-500">{{ notCountedFor(page) }}</td>
                          </tr>
                        </table>
                        
                      </td>
                      <td class="px-3 py-4 text-sm text-right">
                        <div class="grid grid-flow-col auto-cols-auto gap-2">
                            <div v-if="authStore.user">
                              <AppButton v-if="page.rescan && (page.rescan.status === 'SUCCEEDED' || page.rescan.status === 'READY')" @click="importPageDataset(page.id)">Import</AppButton>
                              <AppButton v-else-if="page.rescan" @click="checkPageScanStatus(page.id, page.rescan.id)">Check Status</AppButton>
                              <AppButton v-else @click="rescanPage(page)">Rescan</AppButton>  
                            </div>
                            <AppButton @click="showPage(page.id)">View</AppButton>
                        </div>
                        
                        
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </AppCard> <!-- end users table -->
      </div>
    </div>

    <!-- State: Loading -->
    <!-- TODO: Make this loading state a component -->
    <div v-if="scanStore.isLoading" class="animate-pulse space-y-4">
      <div class="h-4 bg-gray-200 rounded w-2/3"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-1/2"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-3/4"></div>
      <div class="h-4 bg-gray-200 rounded w-2/3"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-1/2"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-3/4"></div>
      <div class="h-4 bg-gray-200 rounded w-2/3"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-1/2"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-3/4"></div>
      <div class="h-4 bg-gray-200 rounded w-2/3"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-1/2"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded"></div>
      <div class="h-4 bg-gray-200 rounded w-3/4"></div>
    </div>
  </LayoutDefault>
</template>

<script setup>
import moment from 'moment'
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { InformationCircleIcon } from '@heroicons/vue/20/solid'
import { useScanStore } from '@/domain/scans/store/useScanStore'
import { useAuthStore } from '@/domain/base/auth/store/useAuthStore'
import LayoutDefault from '@/app/layouts/LayoutDefault.vue'

const isImporting = ref(false)
const router = useRouter()
const route = useRoute()
const scanStore = useScanStore()
const authStore = useAuthStore()


/**
 * Average per affected page, or null when it can't be computed — totals missing (an import
 * that never finished) or no affected pages (0/0). null, not NaN, so the UI can say so
 */
function average(total, pages) {
  if (total == null || !pages) return null
  return total / pages
}
const avgViolationsPerPage = computed(()=>{
  return average(scanStore.scan.violation_count, scanStore.scan.violation_count_pages)
})
const avgWarningsPerPage = computed(()=>{
  return average(scanStore.scan.warning_count, scanStore.scan.warning_count_pages)
})

function displayCount(value) {
  return value ?? '—'
}
function displayAverage(value) {
  return value === null ? '—' : Math.round(value * 10) / 10
}

/**
 * Tint pages that are worse than the scan average. Skipped when an average is unavailable:
 * comparing against null would coerce it to 0 and tint nearly every row
 */
function rowHighlight(page) {
  const avgV = avgViolationsPerPage.value
  const avgW = avgWarningsPerPage.value

  return {
    'even:bg-gray-100': avgV !== null && avgW !== null && avgV > page.violation_count && avgW > page.warning_count,
    'bg-red-100': avgV !== null && avgV < page.violation_count,
    'bg-yellow-100': avgW !== null && avgW < page.warning_count,
  }
}

/**
 * Import state, from scan.import_status (null = scan predates queued imports). A null status
 * with null totals means never imported — or, if pages exist, an import that was cut off
 */
const isImportInProgress = computed(() => ['queued', 'importing'].includes(scanStore.scan?.import_status))
const isDroppedImport = computed(() => {
  const scan = scanStore.scan
  return scan.import_status == null && scan.violation_count == null && scan.pages.length > 0
})
// Completed but stored nothing — re-importable, since there are no rescans to lose
const isEmptyImport = computed(() => scanStore.scan.import_status === 'completed' && scanStore.scan.pages.length === 0)
const isReimport = computed(() => scanStore.scan.import_status === 'failed' || isDroppedImport.value || isEmptyImport.value)
const canImport = computed(() => {
  const scan = scanStore.scan
  if (scan.status !== 'SUCCEEDED') return false
  return scan.import_status === 'failed'
    || isEmptyImport.value
    || (scan.import_status == null && scan.violation_count == null)
})

/**
 * Nothing to export without pages (a running, failed or empty scan), and never for a failed gated
 * scan: an export of it would read as a clean, empty report
 */
const canExport = computed(() => {
  const scan = scanStore.scan
  return !scan.gated_failed && !scan.gated_no_pages && scan.pages.length > 0
})

/**
 * Why a gated scan's run failed, by the backend's allowlisted code (gated_failure_reason). An
 * unknown or missing code falls back to the generic message.
 */
const gatedFailureMessages = {
  preview_rejected: "This scan of a password-protected draft stopped: a page asked for a password the scanner couldn't get past. The preview password may have changed, or a page sits behind another login. Check the password and start a new scan.",
  preview_host_changed: "This scan of a password-protected draft stopped: the draft redirected to a different address. Check the site's URL and start a new scan.",
  host_blocked: "This scan of a password-protected draft stopped: the site's host blocked the scanner. Try again later.",
}

/** A page's not-counted findings (#105): blank for pages imported before #105 or an older backend. */
function notCountedFor(page) {
  const rules = page.not_counted_rules
  if (rules === null || rules === undefined || typeof rules !== 'object') return ''
  return Object.values(rules).reduce((sum, n) => sum + (Number(n) || 0), 0)
}

/** Show the column once any page was counted the new way. */
const hasNotCountedColumn = computed(() =>
  (scanStore.scan?.pages ?? []).some(page => page.not_counted_rules !== null && page.not_counted_rules !== undefined)
)

/** The summary line, only when every page was counted the new way and some have not-counted results. */
const notCountedSummary = computed(() => {
  const summary = scanStore.scan?.not_counted
  return summary?.state === 'all' && summary.pages > 0 && Array.isArray(summary.rules) ? summary : null
})

const importNotice = computed(() => {
  if (scanStore.importMessage) {
    return { tone: 'info', text: scanStore.importMessage }
  }
  // A gated draft scan never shows as a clean, empty report: say what happened instead
  if (scanStore.scan.gated_failed) {
    const code = scanStore.scan.gated_failure_reason
    const reason = Object.hasOwn(gatedFailureMessages, code ?? '') ? gatedFailureMessages[code] : null
    return { tone: 'error', text: reason ?? `This scan of a password-protected draft didn't finish (${scanStore.scan.status}), so there are no results. Start a new scan.` }
  }
  // Only while the import is still failed: after Re-import, the queued notice below takes over
  if (scanStore.scan.gated_no_pages && scanStore.scan.import_status === 'failed') {
    return { tone: 'error', text: "This scan of a password-protected draft finished, but its import stored no pages. Re-import to try again, or start a new scan." }
  }
  switch (scanStore.scan.import_status) {
    case 'queued':
      return { tone: 'info', text: 'Import queued. Results will appear here when it finishes, which can take a few minutes.' }
    case 'importing':
      return { tone: 'info', text: 'Importing results… This page updates when the import finishes.' }
    case 'failed':
      return { tone: 'error', text: 'The last import failed. Re-import to try again.' }
  }
  if (isEmptyImport.value) {
    return { tone: 'error', text: "The import finished, but no pages were found in this scan's results. Re-import to try again." }
  }
  if (isDroppedImport.value) {
    const count = scanStore.scan.pages.length
    return { tone: 'error', text: `This import didn't finish: only ${count} page${count === 1 ? ' was' : 's were'} saved. Re-import to load the full scan.` }
  }
  return null
})

/**
 * While an import is queued or running, re-fetch every 10s so the results appear when it
 * finishes. Stops on its own once the status settles, and when leaving the page
 */
const POLL_MS = 10000
let pollTimer = null

// Following a run that hasn't finished (followRun, below). Declared before the import watcher,
// which runs immediately and stops the run follow.
const FINAL_STATUSES = ['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT']
const CLAIM_WAIT_MS = 6 * 60 * 1000
const MAX_FOLLOW_MS = 5 * 60 * 60 * 1000 + CLAIM_WAIT_MS
const MAX_FAILURES = 3
const scanId = route.params.scan
let isUnmounted = false
let runTimer = null
let followSince = null
let finalSince = null
let failures = 0
const followStopped = ref(false)
function stopPolling() {
  clearInterval(pollTimer)
  pollTimer = null
}
watch(() => scanStore.scan?.import_status, () => {
  if (isImportInProgress.value && !pollTimer) {
    stopRunPolling()
    pollTimer = setInterval(() => scanStore.refresh(route.params.scan), POLL_MS)
  } else if (!isImportInProgress.value) {
    stopPolling()
  }
}, { immediate: true })
onUnmounted(stopPolling)

/**
 * Follow a scan whose run hasn't finished, quietly (no loading skeleton), every 10s: each status
 * poll costs two Apify calls on a rate-limited public route. Once the run is final, re-fetch the
 * scan (which brings gated_failed and import_status) until the automatic import is claimed, which
 * can take up to 5 minutes; the import watcher above takes over from there.
 *
 * Bounded: stops on leaving the page, after 3 failed polls in a row, and after the longest a run
 * can last (the 5-hour run timeout) plus the claim wait. A reload starts it again.
 */
function stopRunPolling() {
  clearTimeout(runTimer)
  runTimer = null
}
async function followRun() {
  const scan = scanStore.scan
  followSince ??= Date.now()
  if (isUnmounted || !scan || scan.import_status != null || scan.pages.length || Date.now() - followSince > MAX_FOLLOW_MS) {
    return stopRunPolling()
  }

  try {
    if (!FINAL_STATUSES.includes(scan.status)) {
      await scanStore.pollStatus(scanId)
    }
    // Final now (possibly just turned): re-fetch straight away for gated_failed and import_status
    if (FINAL_STATUSES.includes(scanStore.scan.status)) {
      finalSince ??= Date.now()
      await scanStore.refresh(scanId)
      // Unsuccessful runs are never imported; a successful one that isn't claimed in time stops
      // here, and its Import button stays.
      if (scanStore.scan.status !== 'SUCCEEDED' || Date.now() - finalSince > CLAIM_WAIT_MS) {
        return stopRunPolling()
      }
    }
    failures = 0
  } catch (error) {
    if (++failures >= MAX_FAILURES) {
      followStopped.value = true
      return stopRunPolling()
    }
  }

  if (runTimer !== null && !isUnmounted) {
    runTimer = setTimeout(followRun, POLL_MS)
  }
}
onUnmounted(() => {
  isUnmounted = true
  stopRunPolling()
})
const reviewablePageCount = computed(()=>{
  return scanStore.scan.pages.filter(page => page.customer_reviewable).length
})

async function importDataset(scanId) {
  isImporting.value = true

  // Returns as soon as the import is queued; the import_status watcher follows it from here
  await scanStore.importDataset(scanId).finally(() => {
    isImporting.value = false
  })
}

async function exportIssues() {
  await scanStore.exportIssues(scanStore.scan.id)
}

async function showPage(pageId) {
  router.push({ name: 'page', params: { scan: route.params.scan, page: pageId } })
}
async function rescanPage(page) {
  const page_id = page.id;
  const site_id = scanStore.scan.site.id;
  const scan_id = scanStore.scan.id;
  
  
  scanStore.rescanPage(site_id, scan_id, page_id);
  // console.log(organization_id, site_id, scan_id, page_id);
}

async function importPageDataset(page_id) {
  
  const site_id = scanStore.scan.site.id;
  const scan_id = scanStore.scan.id;
  scanStore.importPageDataset(site_id, scan_id, page_id)
  

}
async function checkPageScanStatus(page_id, scan_id) {
  
  scanStore.checkPageScanStatus(page_id, scan_id);

}

onMounted(() => {
  scanStore.importMessage = null
  scanStore.show(scanId).then(() => {
    // Not imported yet: follow the run quietly until it finishes and its import is claimed.
    // Not if the page was already left while the scan loaded.
    if (!isUnmounted && !scanStore.scan.pages.length && scanStore.scan.import_status == null) {
      runTimer = setTimeout(followRun, 0)
    }
  })
})
</script>
