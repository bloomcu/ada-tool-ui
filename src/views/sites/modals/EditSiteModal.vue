<template>
  <AppModal 
    size="md"
    @closed="siteStore.toggleEditModal" 
    :open="siteStore.editModalOpen"
  >
    <div class="flex justify-between">
      <h3 class="text-lg font-medium leading-7 text-gray-900 tracking-tight sm:truncate sm:text-2xl">Edit site</h3>  
      <AppButton variant="warning" @click="destroy(siteStore.site.id)">Delete Site</AppButton>
    </div>
    
    <form action="#" @submit.prevent="update()" class="flex flex-col gap-3">
      <ScanFrequencySelect v-model="siteStore.site.scan_schedule" :errors="errorStore.errors.scan_schedule" />
      <AppInput v-model="siteStore.site.title" label="Title" placeholder="Primary Website" required />
      <AppInput v-model="siteStore.site.domain" label="Domain" placeholder="acmecu.com" required :errors="errorStore.errors.domain" />
      <AppInput
        v-model="siteStore.site.scan_notification_emails"
        label="Notification emails"
        placeholder="accessibility@example.com, dev@example.com"
      />
      <div>
         <label for="include_3pi" class="block text-sm font-medium leading-6 text-gray-900 mb-2">Include 3rd Party Integrations?</label>
          <select v-model="siteStore.site.include_3pi" class="rounded-md border-gray-300 text-sm focus:border-indigo-500 focus:ring-indigo-500 w-full">
            <option :value="1">Include 3PI</option>
            <option :value="0">Exclude 3PI</option>
          </select>
      </div>
      
      <AppButton :loading="siteStore.loading" class="w-full">Update</AppButton>
    </form>
  </AppModal>
</template>

<script setup>
import { watch } from 'vue'
import { useSiteStore } from '@/domain/sites/store/useSiteStore'
import { useErrorStore } from '@/app/store/base/useErrorStore'
import ScanFrequencySelect from '@/app/components/site/forms/ScanFrequencySelect.vue'

const emit = defineEmits(['deleted']);

const siteStore = useSiteStore()
const errorStore = useErrorStore()

// A refusal from the last attempt shouldn't greet the next one
watch(() => siteStore.editModalOpen, open => {
  if (open) {
    errorStore.emptyErrors()
  }
})

function update() {
  siteStore.update()
    .then(() => {
      siteStore.toggleEditModal()
    })
    .catch(() => {
      // Stays open: a 422's field errors are shown from the error store
    })
}
function destroy(id) {
  siteStore.destroy(id).then(() => {
    emit('deleted')
  })
}
</script>
