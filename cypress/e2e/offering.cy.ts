import { catalog_launched, category_dft, local_items, loginAcc, productOffering, productSpec } from "../support/constants"

class PriceComponent {
    public name: string;
    public description: string;
    public price: number;
    public type: 'one time' | 'recurring' | 'recurring-prepaid' | 'usage';
    public recurringType?: 'day' | 'week' | 'month' | 'year';
    public usageInput?: [string, string];

}

describe('/dashboard/offerings/offers',{
    viewportHeight: 1080,
    viewportWidth: 1920,
  },
  () => {

    beforeEach(()=>{
        loginAcc()
    })

    it('should create a offering correctly', () => {

        const newCatalog = { id: 'test', href: 'test',name: 'catalogTest', description: '', lifecycleStatus: 'Launched', relatedParty: [{
            id: local_items.partyId,
            role: 'Seller',
            '@referredType': ''
        }]}

        interceptors(productSpec, productOffering, newCatalog, catalog_launched[0], category_dft, undefined)

        // Starting the form filling
        cy.visit('/dashboard/offerings/offers')
        cy.wait('@productOff')
        cy.get('@productOff.all').its('length').should('be.gte', 1)

        cy.getBySel('newOffering').click()

        fillOffer(productOffering, newCatalog)

        cy.wait('@offPOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', productOffering.name).and.be.a('string')
            expect(payload).to.have.property('description', productOffering.description).and.be.a('string')
            expect(payload).to.have.property('lifecycleStatus', productOffering.lifecycleStatus).and.be.a('string')
        });
        cy.getBySel('offers').find('tbody tr').should('have.length', 1)
        cy.getBySel('offers').find('td').eq(0).should('contain.text', productOffering.name)
        // The list has no column of status or of type any more: it opens on the Draft tab (the status is in the URL)
        // and its columns are the name, the categories, the last update and the row menu
        cy.location('search').should('contain', 'status=' + productOffering.lifecycleStatus)
        cy.getBySel('offers').find('td').eq(2).should('include.text', '16/05/25, 11:28')
        cy.getBySel('offers').find('td').eq(3).find('button').should('have.length', 1)

    })
    it('should create a offering with recurring price plan correctly', () => {

        const newCatalog = { id: 'catalogId', href: 'catalogId',name: 'catalogTest', description: '', lifecycleStatus: 'Launched', relatedParty: [{
            id: local_items.partyId,
            role: 'Seller',
            '@referredType': ''
        }]}

        const pricePlan = {
            name: 'test price plan',
            description: 'description price plan test'
        }
        const priceComponent  : PriceComponent = {
            name: 'test price component',
            description: 'description price component',
            type: 'recurring',
            price: 5.12,
            recurringType: 'week'
        }

        interceptors(productSpec, productOffering, newCatalog, catalog_launched[0], category_dft, {usage:[]})

        cy.visit('/dashboard/offerings/offers')
        cy.wait('@productOff')
        cy.get('@productOff.all').its('length').should('be.gte', 1)

        cy.getBySel('newOffering').click()

        fillOffer(productOffering, newCatalog, pricePlan, priceComponent)


        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', priceComponent.name).and.be.a('string')
            expect(payload).to.have.property('description', priceComponent.description).and.be.a('string')
            expect(payload.price).to.have.property('value', priceComponent.price)
            if(priceComponent.recurringType){
                expect(payload).to.have.property('recurringChargePeriodType', priceComponent.recurringType)
            }
        });
        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', pricePlan.name).and.be.a('string')
            expect(payload).to.have.property('description', pricePlan.description).and.be.a('string')
            expect(payload).to.have.property('bundledPopRelationship')

        });
        cy.wait('@offPOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', productOffering.name).and.be.a('string')
            expect(payload).to.have.property('description', productOffering.description).and.be.a('string')
            expect(payload).to.have.property('lifecycleStatus', productOffering.lifecycleStatus).and.be.a('string')
        });
        cy.getBySel('offers').find('tbody tr').should('have.length', 1)
        cy.getBySel('offers').find('td').eq(0).should('contain.text', productOffering.name)
        // The list has no column of status or of type any more: it opens on the Draft tab (the status is in the URL)
        // and its columns are the name, the categories, the last update and the row menu
        cy.location('search').should('contain', 'status=' + productOffering.lifecycleStatus)
        cy.getBySel('offers').find('td').eq(2).should('include.text', '16/05/25, 11:28')
        cy.getBySel('offers').find('td').eq(3).find('button').should('have.length', 1)

    })
    it('should create a offering with per usage price plan correctly', () => {

        const newCatalog = { id: 'catalogId', href: 'catalogId',name: 'catalogTest', description: '', lifecycleStatus: 'Launched', relatedParty: [{
            id: local_items.partyId,
            role: 'Seller',
            '@referredType': ''
        }]}

        const usageSpecs = [
            {
                "id": "urn:ngsi-ld:usageSpecification:mock",
                "href": "urn:ngsi-ld:usageSpecification:mock",
                "description": "u1",
                "name": "u1",
                // Only the published metrics can be priced
                "lifecycleStatus": "Launched",
                "relatedParty": [
                    {
                        "id": "mock:organization",
                        "href": "mock:organization",
                        "role": "Seller",
                        "@referredType": null
                    }
                ],
                "specCharacteristic": [
                    {
                        "description": "m1",
                        "name": "m1",
                        "valueType": "number"
                    },
                    {
                        "description": "m2",
                        "name": "m2",
                        "valueType": "number"
                    }
                ]
            }
        ]

        const pricePlan = {
            name: 'test price plan',
            description: 'description price plan test'
        }
        const priceComponent  : PriceComponent = {
            name: 'test price component',
            description: 'description price component',
            type: 'usage',
            price: 5.12,
            usageInput: ['u1', 'm1']
        }

        interceptors(productSpec, productOffering, newCatalog, catalog_launched[0], category_dft, {usage:usageSpecs})

        cy.visit('/dashboard/offerings/offers')
        cy.wait('@productOff')
        cy.get('@productOff.all').its('length').should('be.gte', 1)

        cy.getBySel('newOffering').click()

        fillOffer(productOffering, newCatalog, pricePlan, priceComponent)

        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', priceComponent.name).and.be.a('string')
            expect(payload).to.have.property('description', priceComponent.description).and.be.a('string')
            expect(payload.price).to.have.property('value', priceComponent.price)
            if(priceComponent.recurringType){
                expect(payload).to.have.property('recurringChargePeriodType', priceComponent.recurringType)
            }

        });
        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', pricePlan.name).and.be.a('string')
            expect(payload).to.have.property('description', pricePlan.description).and.be.a('string')
            expect(payload).to.have.property('bundledPopRelationship')

        });
        cy.wait('@offPOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', productOffering.name).and.be.a('string')
            expect(payload).to.have.property('description', productOffering.description).and.be.a('string')
            expect(payload).to.have.property('lifecycleStatus', productOffering.lifecycleStatus).and.be.a('string')
        });
        cy.getBySel('offers').find('tbody tr').should('have.length', 1)
        cy.getBySel('offers').find('td').eq(0).should('contain.text', productOffering.name)
        // The list has no column of status or of type any more: it opens on the Draft tab (the status is in the URL)
        // and its columns are the name, the categories, the last update and the row menu
        cy.location('search').should('contain', 'status=' + productOffering.lifecycleStatus)
        cy.getBySel('offers').find('td').eq(2).should('include.text', '16/05/25, 11:28')
        cy.getBySel('offers').find('td').eq(3).find('button').should('have.length', 1)

    })
    it('should create a offering with recurring-prepaid price plan correctly', () => {

        const newCatalog = { id: 'catalogId', href: 'catalogId',name: 'catalogTest', description: '', lifecycleStatus: 'Launched', relatedParty: [{
            id: local_items.partyId,
            role: 'Seller',
            '@referredType': ''
        }]}

        const pricePlan = {
            name: 'test price plan',
            description: 'description price plan test'
        }
        const priceComponent  : PriceComponent = {
            name: 'test price component',
            description: 'description price component',
            type: 'recurring-prepaid',
            price: 5.12,
            recurringType: 'week'
        }

        interceptors(productSpec, productOffering, newCatalog, catalog_launched[0], category_dft, {usage: []})

        cy.visit('/dashboard/offerings/offers')
        cy.wait('@productOff')
        cy.get('@productOff.all').its('length').should('be.gte', 1)

        cy.getBySel('newOffering').click()

        fillOffer(productOffering, newCatalog, pricePlan, priceComponent)

        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', priceComponent.name).and.be.a('string')
            expect(payload).to.have.property('description', priceComponent.description).and.be.a('string')
            expect(payload.price).to.have.property('value', priceComponent.price)
            if(priceComponent.recurringType){
                expect(payload).to.have.property('recurringChargePeriodType', priceComponent.recurringType)
            }

        });
        cy.wait('@offPricePOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', pricePlan.name).and.be.a('string')
            expect(payload).to.have.property('description', pricePlan.description).and.be.a('string')
            expect(payload).to.have.property('bundledPopRelationship')

        });
        cy.wait('@offPOST').then((interception) => {
            const payload = interception.request.body
            expect(payload).to.have.property('name', productOffering.name).and.be.a('string')
            expect(payload).to.have.property('description', productOffering.description).and.be.a('string')
            expect(payload).to.have.property('lifecycleStatus', productOffering.lifecycleStatus).and.be.a('string')
        });
        cy.getBySel('offers').find('tbody tr').should('have.length', 1)
        cy.getBySel('offers').find('td').eq(0).should('contain.text', productOffering.name)
        // The list has no column of status or of type any more: it opens on the Draft tab (the status is in the URL)
        // and its columns are the name, the categories, the last update and the row menu
        cy.location('search').should('contain', 'status=' + productOffering.lifecycleStatus)
        cy.getBySel('offers').find('td').eq(2).should('include.text', '16/05/25, 11:28')
        cy.getBySel('offers').find('td').eq(3).find('button').should('have.length', 1)

    })
  })



const interceptors = (productSpec:any, productOfferingPOST:any, newCatalog:any, defaultCatalog: any, defaultCategory:any, offPricePOST:any) => {
    const specResponse = [[productSpec], []]
    let specCall = 0
    let offeringCreated = false

    // The catalogues the seller can publish to (the catalogue picker of the first step)
    cy.intercept({method: 'GET', url: '**/catalog/catalog?*'}, {statusCode: 200, body: [newCatalog]}).as('catalogs')
    cy.intercept({method: 'GET', url: '**/catalog/productOffering?*'}, (res)=>{
        res.reply({
            statusCode: 200,
            body: offeringCreated ? [productOfferingPOST] : []
        })
    }).as('productOff')
    cy.intercept({method: 'GET', url: '**/catalog/productSpecification?*'}, (res)=>{
        res.reply({
            statusCode: 200,
            body: specResponse[Math.min(specCall++, specResponse.length - 1)]
        })
    }).as('productSpec')

    cy.intercept({method: 'GET', url: '**/catalog/catalog/urn:ngsi-ld:catalog:32828e1d-4652-4f4c-b13e-327450ce83c6'}, {statusCode: 200, body: defaultCatalog}).as('defaultCatalog')
    cy.intercept({method: 'GET', url: '**/catalog/category/urn:ngsi-ld:category:*'}, {statusCode: 200, body: defaultCategory}).as('defaultCategory')
    cy.intercept({method: 'GET', url: '**/catalog/category?*'}, {statusCode: 200, body: []}).as('categories')

    cy.intercept({method: 'POST', url: `**/catalog/catalog/${newCatalog.id}/productOffering`}, (req)=>{
        offeringCreated = true
        req.reply({statusCode: 201, body: productOfferingPOST})
    }).as('offPOST')
    // Requests of the dashboard shell
    cy.intercept({method: 'GET', url: '**/analytics/dashboards'}, {statusCode: 200, body: []}).as('dashboards')
    cy.intercept({method: 'GET', url: '**/paymentInfo'}, {statusCode: 200, body: []}).as('paymentInfo')
    // The usage specifications that can be priced and the price components / plans that are created
    cy.intercept({method: 'GET', url: '**/usage/usageSpecification?*'}, {statusCode: 200, body: offPricePOST?.usage ?? []}).as('usageGET')
    cy.intercept({method: 'GET', url: '**/usage/usageSpecification/*'}, {statusCode: 200, body: offPricePOST?.usage?.[0] ?? {}}).as('usageByIdGET')
    cy.intercept({method: 'POST', url: '**/catalog/productOfferingPrice'}, {statusCode: 201, body: offPricePOST ?? {}}).as('offPricePOST')
}

// Fills the whole wizard of a generic offer (step by step) and saves it as a draft
const fillOffer = (productOffering: any, catalog: any, pricePlan: any = null, priceComponent: PriceComponent | null = null) => {
    generalStep(productOffering, catalog)
    categoryStep()
    productSpecStep()
    licenseStep()
    priceStep(pricePlan, priceComponent)
    procurementStep()
}

const next = () => cy.getBySel('stepperNext').click()

const generalStep = (productOffering: any, catalog: any) => {
    cy.getBySel('offerName').type(productOffering.name)
    cy.getBySel('offerVersion').should('have.value', productOffering.version)
    cy.getBySel('offerCatalogSelect').click()
    cy.contains(catalog.name).click()
    cy.getBySel('textArea').type(productOffering.description)
    next()
}

const categoryStep = () => {
    cy.wait('@defaultCatalog')
    cy.wait('@defaultCategory')
    cy.getBySel('offerRootCategorySelect').click()
    cy.contains(category_dft.name).click()
    next()
}

const productSpecStep = () => {
    cy.wait('@productSpec')
    cy.getBySel('prodSpecs').find('tbody tr').should('have.length', 1)
    cy.getBySel('prodSpecs').find('tbody tr').eq(0).click()
    next()
}

const licenseStep = () => {
    next()
}

const priceStep = (pricePlan: any = null, priceComponent: PriceComponent | null = null) => {
    if (pricePlan) {
        cy.getBySel('pricePlanTypePaid').click()
        cy.getBySel('newPricePlan').click()
        // Paid plans require choosing Standard/Flex first; Flex needs no configuration profile to save.
        cy.getBySel('planSubtypeFlex').click()
        cy.getBySel('planSubtypeContinue').click()
        cy.getBySel('pricePlanName').type(pricePlan.name)
        cy.getBySel('textArea').type(pricePlan.description)
        cy.getBySel('savePricePlan').find('button').should('be.disabled')
        if (priceComponent) {
            cy.getBySel('newPriceComponent').click()
            cy.getBySel('priceComponentName').type(priceComponent.name)
            cy.getBySel('priceComponentDescription').find('[data-cy="textArea"]').type(priceComponent.description)
            cy.getBySel('price').type(String(priceComponent.price))
            cy.getBySel('priceType').select(priceComponent.type)
            if (priceComponent.recurringType) {
                cy.getBySel('recurringType-' + priceComponent.recurringType).click()
            } else if (priceComponent.usageInput) {
                cy.wait('@usageGET')
                cy.getBySel('usageInput').select(priceComponent.usageInput[0])
                cy.getBySel('usageMetric').select(priceComponent.usageInput[1])
            }
            cy.getBySel('savePriceComponent').click()
        }
        cy.getBySel('savePricePlan').click()
    }
    next()
}

const procurementStep = () => {
    cy.getBySel('stepperSubmit').click()
    // The preview of the offer asks whether to publish it or to keep it as a draft (a draft is created as Active)
    cy.getBySel('previewSaveDraft').click()
}
