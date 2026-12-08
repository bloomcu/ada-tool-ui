<template>
  <AppModal 
    size="md"
    @closed="siteStore.toggleCreateModal" 
    :open="siteStore.createModalOpen"
  >
    <form action="#" @submit.prevent="create()" class="flex flex-col gap-3">
      <h3 class="text-lg font-medium leading-7 text-gray-900 tracking-tight sm:truncate sm:text-2xl">Create site</h3>
      <ScanFrequencySelect v-model="newSite.scan_schedule" :errors="errorStore.errors.scan_schedule" />
      <AppInput v-model="newSite.title" label="Title" placeholder="Primary Website" required />
      <AppInput v-model="newSite.domain" label="Domain" placeholder="acmecu.com" required :errors="errorStore.errors.domain" />
      <AppInput
        v-model="newSite.scan_notification_emails"
        label="Notification emails"
        placeholder="accessibility@example.com, dev@example.com"
      />
      <div>
          <label for="include_3pi" class="block text-sm font-medium leading-6 text-gray-900 mb-2">Include 3rd Party Integrations?</label>
         <select v-model="newSite.include_3pi" class="rounded-md border-gray-300 text-sm focus:border-indigo-500 focus:ring-indigo-500 w-full " id="include_3pi">
          <option :value="1">Include 3PI</option>
          <option :value="0">Exclude 3PI</option>
        </select>
      </div>
      <AppButton :loading="siteStore.loading" class="w-full">Create</AppButton>
    </form>
  </AppModal>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useSiteStore } from '@/domain/sites/store/useSiteStore'
import { useErrorStore } from '@/app/store/base/useErrorStore'
import ScanFrequencySelect from '@/app/components/site/forms/ScanFrequencySelect.vue'

const siteStore = useSiteStore()
const errorStore = useErrorStore()

// A refusal from the last attempt shouldn't greet the next one
watch(() => siteStore.createModalOpen, open => {
  if (open) {
    errorStore.emptyErrors()
  }
})

const newSite = ref({
  title: '',
  url: 'https://',
  scan_schedule: 'manual',
  scan_notification_emails: '',
})

function create() {
  siteStore.store(newSite.value)
    .then(() => {
      siteStore.toggleCreateModal()
      
      newSite.value = {
        title: '',
        include_3pi: 1,
        url: 'https://',
        scan_schedule: 'manual',
        scan_notification_emails: '',
      }
    })
    .catch(() => {
      // Stays open: a 422's field errors are shown from the error store
    })
}
</script>
