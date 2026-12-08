<template>
  <LayoutWithSidebar>
    <template #topbar>
      <h1 class="text-2xl font-medium leading-6 text-gray-900 tracking-tight">Sites</h1>
      <AppButton variant="secondary" @click="siteStore.toggleCreateModal">Create site</AppButton>
    </template>

    <!-- Sites -->
    <AppCard v-if="siteStore.sites && siteStore.sites.length" padding="none">
      <ul role="list" class="divide-y divide-gray-100">
        <li v-for="site in siteStore.sites" :key="site.id" class="relative flex justify-between gap-x-6 px-4 py-5 hover:bg-gray-50 sm:px-6">
          <div class="min-w-0 flex-auto">
            <p class="text-sm leading-5 text-gray-500">{{ site.title }}</p>
            <p class="mt-1 text-base font-medium leading-6 text-gray-900">{{ site.domain }}</p>
            <p class="mt-1 text-base text-indigo-600">{{ site.scan_count }} scans</p>

            <RouterLink :to="{ name: 'showSite', params: { site: site.id } }">
              <span class="absolute inset-x-0 -top-px bottom-0" />
            </RouterLink>
          </div>

          <!-- z-10: above the row's full-size link, so typing in the field doesn't navigate away -->
          <div class="flex items-start gap-x-4 z-10">
            <!-- Drafts only: the backend refuses a password for any other site. No <form> and a
                 neutral name: a submitted form with a password field is what browsers and password
                 managers offer to save -->
            <div v-if="isDraftDomain(site.domain)" class="w-56">
              <AppInput
                v-model="previewPasswords[site.id]"
                type="password"
                label="Preview password (not saved)"
                name="draft-access"
                autocomplete="off"
                :input-attrs="passwordManagerOptOut"
                placeholder="Only if the draft is protected"
                :errors="scanErrors[site.id]"
                @keydown.enter.prevent="!$event.isComposing && runScan(site.id)"
              />
            </div>
            <div :class="{ 'mt-8': isDraftDomain(site.domain) }">
              <div class="flex items-center gap-x-4">
                <AppButton @click="runScan(site.id)" :loading="scanningSiteId === site.id">Scan this site</AppButton>
                <AppButton variant="tertiary" :to="{ name: 'showSite', params: { site: site.id } }">View</AppButton>
              </div>
              <!-- Public sites have no field to show an error under -->
              <p v-if="!isDraftDomain(site.domain) && scanErrors[site.id]" class="mt-2 max-w-xs text-sm text-red-600" role="alert">
                {{ scanErrors[site.id][0] }}
              </p>
            </div>
          </div>
        </li>
      </ul>
    </AppCard>

    <!-- Empty state -->
    <div v-else class="text-center bg-slate-50 rounded-2xl py-12 px-2">
      <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      </svg>
      <h2 class="mt-2 text-lg font-medium text-gray-900">No sites</h2>
      <p class="mt-1 text-gray-500">Get started by creating a new site.</p>
      <AppButton @click="siteStore.toggleCreateModal" class="mt-4">Create site</AppButton>
    </div>

    <!-- Modal -->
    <CreateSiteModal/>
  </LayoutWithSidebar>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSiteStore } from '@/domain/sites/store/useSiteStore'
import { useAuthStore } from '@/domain/base/auth/store/useAuthStore'
import { siteApi as SiteApi } from '@/domain/sites/api/siteApi'
import LayoutWithSidebar from '@/app/layouts/LayoutWithSidebar.vue'
import CreateSiteModal from '@/views/sites/modals/CreateSiteModal.vue'

const router = useRouter()
const siteStore = useSiteStore()
const authStore = useAuthStore()

/**
 * A gated draft's preview password, per site. Kept in this component only and cleared on each
 * try: never passed to a store action (dev builds record action arguments), never saved.
 */
const previewPasswords = reactive({})
const scanErrors = reactive({})
const scanningSiteId = ref(null)

/** What 1Password, LastPass, Bitwarden and Dashlane read to leave a field alone. */
const passwordManagerOptOut = {
  'data-1p-ignore': '',
  'data-lpignore': 'true',
  'data-bwignore': '',
  'data-form-type': 'other',
}

/** The backend's draft-host test (Site::isDraftDomain): a MetriFi draft, name.metrifi.dev. */
function isDraftDomain(domain) {
  return /(^|[^a-z0-9-])metrifi\.dev([^a-z0-9-]|$)/i.test(domain ?? '')
}

/**
 * Start a full-site scan. One at a time, until the scan page has opened: the gate check takes a
 * few seconds, and a second click would start a second billed run. A refusal (422) shows on the
 * password field; any other error says a run may have started, so nobody retries blind.
 */
async function runScan(siteId) {
  if (scanningSiteId.value !== null) {
    return
  }
  scanningSiteId.value = siteId
  scanErrors[siteId] = null

  const password = previewPasswords[siteId] || null
  delete previewPasswords[siteId]

  try {
    const response = await SiteApi.runScan(authStore.organization, siteId, password)
    await router.push({ name: 'scan', params: { scan: response.data.data.id } })
  } catch (error) {
    scanErrors[siteId] = error.response?.status === 422
      ? error.response.data?.errors?.preview_password ?? [error.response.data?.message || "The scan couldn't be started."]
      : ["The scan couldn't be started. A run may already have begun: check this site's scans before trying again."]
  } finally {
    scanningSiteId.value = null
  }
}

onMounted(() => {
  siteStore.index()
})
</script>
