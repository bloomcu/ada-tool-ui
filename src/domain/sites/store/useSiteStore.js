import { defineStore, acceptHMRUpdate } from 'pinia'
import { siteApi as SiteApi } from '@/domain/sites/api/siteApi'

import { useAuthStore } from '@/domain/base/auth/store/useAuthStore'

export const useSiteStore = defineStore('siteStore', {
    state: () => ({
        sites: [],
        site: null,
        isLoading: true,
        createModalOpen: false,
        editModalOpen: false,
    }),
    
    actions: {
        index(params) {
          const auth = useAuthStore()
          this.isLoading = true
          this.sites = []
          
          SiteApi.index(auth.organization, params)
            .then(response => {
              this.sites = response.data.data
              this.isLoading = false
            }).catch(error => {
              console.log('Error', error.response.data)
            })
        },
        
        async store(site) {
          const auth = useAuthStore()
          this.isLoading = true
          
          // Rethrown so the modal stays open on a refusal (e.g. a schedule on a draft site)
          await SiteApi.store(auth.organization, site)
            .then(response => {
              this.sites.push(response.data.data)
            }).catch(error => {
              console.log('Error', error.response?.data)
              throw error
            }).finally(() => {
              this.isLoading = false
            })
        },
        
        show(id) {
          const auth = useAuthStore()
          this.isLoading = true
          
          SiteApi.show(auth.organization, id)
            .then(response => {
              this.site = response.data.data
              this.site.scan_notification_emails = this.site.scan_notification_emails || ''
              this.isLoading = false
            })
        },
        
        async update() {
          const auth = useAuthStore()
          this.isLoading = true
          
          // Rethrown so the modal stays open on a refusal; the loading flag clears either way
          await SiteApi.update(auth.organization, this.site.id, this.site)
            .finally(() => {
              this.isLoading = false
            })
        },
        
        async destroy(id) {
          const auth = useAuthStore()
          this.isLoading = true
          
          await SiteApi.destroy(auth.organization, id)
            .then(response => {
              this.sites = this.sites.filter((site) => site.id !== id)
              this.isLoading = false
            })
        },

        toggleCreateModal() {
          this.createModalOpen = !this.createModalOpen
        },

        toggleEditModal() {
          this.editModalOpen = !this.editModalOpen
        },
    }
})

/**
 * Enable hot reload on store updates
 * https://pinia.vuejs.org/cookbook/hot-module-replacement.html
 */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useSiteStore, import.meta.hot))
}
