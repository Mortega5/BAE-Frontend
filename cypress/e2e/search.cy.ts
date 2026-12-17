import { category_dft, checkHeaderPreLogin } from "../support/constants"

// Offers without productSpecification/productOfferingPrice, so the page needs no extra requests
// to render the cards (specs and prices are only fetched when an offer references them).
const offer = (n: number, name: string) => ({
  id: `urn:ngsi-ld:product-offering:${n}`,
  href: `urn:ngsi-ld:product-offering:${n}`,
  name,
  description: `Description of ${name}`,
  version: '0.1',
  lifecycleStatus: 'Launched',
  lastUpdate: '2025-05-16T09:28:09.040567386Z',
})

const allOffers = [offer(1, 'Alpha offer'), offer(2, 'Beta offer'), offer(3, 'Gamma offer')]

describe('/search', {
    viewportHeight: 800,
    viewportWidth: 1080,
  },
  () => {

    beforeEach(() => {
      checkHeaderPreLogin()
    })

    it('should list the launched offerings', () => {
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, {
        statusCode: 200,
        headers: { 'x-total-count': String(allOffers.length) },
        body: allOffers,
      }).as('offerings')

      cy.visit('/search')
      cy.wait('@offerings').its('request.query').should('include', { lifecycleStatus: 'Launched' })

      cy.getBySel('baeCard').should('have.length', allOffers.length)
      allOffers.forEach(o => cy.getBySel('baeCard').contains(o.name).should('be.visible'))
      cy.getBySel('searchNoOffersFound').should('not.exist')
      // Everything fits in one page, so there is nothing more to load
      cy.getBySel('loadMore').should('not.exist')
    })

    it('should send the typed text as the search and show only what the backend returns', () => {
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, (req) => {
        const searched = req.query['keyword'] ?? req.query['name*']
        req.reply({
          statusCode: 200,
          headers: { 'x-total-count': searched ? '1' : String(allOffers.length) },
          body: searched ? [allOffers[1]] : allOffers,
        })
      }).as('offerings')

      cy.visit('/search')
      cy.wait('@offerings')
      cy.getBySel('baeCard').should('have.length', allOffers.length)

      cy.get('app-search-input input').type('beta{enter}')
      cy.wait('@offerings').then(({ request }) => {
        // `keyword` with a search engine, a name regex without it; either way it carries the text
        const sent = request.query['keyword'] ?? request.query['name*']
        expect(String(sent).toLowerCase()).to.contain('beta')
      })

      cy.getBySel('baeCard').should('have.length', 1)
      cy.getBySel('baeCard').contains('Beta offer').should('be.visible')
      cy.url().should('contain', 'beta')

      // Clearing the field drops the search and brings the full list back
      cy.get('app-search-input input').clear()
      cy.getBySel('baeCard').should('have.length', allOffers.length)
    })

    it('should show the empty state when nothing matches', () => {
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, {
        statusCode: 200,
        headers: { 'x-total-count': '0' },
        body: [],
      }).as('offerings')

      cy.visit('/search')
      cy.wait('@offerings')

      cy.getBySel('searchNoOffersFound').should('be.visible')
      cy.getBySel('baeCard').should('not.exist')
    })

    it('should load the next page when there are more offerings than fit in one', () => {
      const many = Array.from({ length: 8 }, (_, i) => offer(i + 1, `Offer ${i + 1}`))
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, (req) => {
        const offset = Number(req.query['offset'] ?? 0)
        const limit = Number(req.query['limit'] ?? many.length)
        req.reply({
          statusCode: 200,
          headers: { 'x-total-count': String(many.length) },
          body: many.slice(offset, offset + limit),
        })
      }).as('offerings')

      cy.visit('/search')
      cy.wait('@offerings')
      cy.getBySel('baeCard').should('have.length', 6)

      cy.getBySel('loadMore').click()
      cy.wait('@offerings').its('request.query.offset').should('eq', '6')
      cy.getBySel('baeCard').should('have.length', many.length)
      cy.getBySel('loadMore').should('not.exist')
    })

    it('should sort the offerings through the sort dropdown', () => {
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, {
        statusCode: 200,
        headers: { 'x-total-count': String(allOffers.length) },
        body: allOffers,
      }).as('offerings')

      cy.visit('/search')
      // Newest first by default
      cy.wait('@offerings').its('request.query').should('include', { sort: '-lastUpdate' })

      cy.getBySel('sortToggle').first().click()
      cy.getBySel('sort-name_asc').first().click()
      cy.wait('@offerings').its('request.query').should('include', { sort: 'name' })
      cy.url().should('contain', 'name_asc')

      cy.getBySel('sortToggle').first().click()
      cy.getBySel('sort-name_desc').first().click()
      cy.wait('@offerings').its('request.query').should('include', { sort: '-name' })
    })

    it('should filter the offerings by category', () => {
      // The category list comes from the categories of the default catalog (mocked by checkHeaderPreLogin)
      cy.intercept({ method: 'GET', pathname: '/catalog/productOffering' }, {
        statusCode: 200,
        headers: { 'x-total-count': String(allOffers.length) },
        body: allOffers,
      }).as('offerings')

      cy.visit('/search')
      cy.wait('@offerings')

      cy.getBySel('searchCategoryFilter').find('input').click()
      cy.getBySel('searchCategoryFilter').contains('li', category_dft.name).click()

      cy.wait('@offerings').its('request.query').should('include', { 'category.id': category_dft.id })
      cy.url().should('contain', category_dft.id)
    })
  })
