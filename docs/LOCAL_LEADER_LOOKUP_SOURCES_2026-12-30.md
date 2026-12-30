# Simplified local lookup source review — 2026-12-30

All links are static, no query parameters or referrer forwarded; new direct routes are official public starting points, not an automatic worldwide address-to-official database. No address is entered on OneTomorrow. Users enter the least required information on the chosen official service subject to its privacy terms.

- USAGov elected officials: https://www.usa.gov/elected-officials — local mayor city/name and county executive ZIP/map links; broad local/state/national guidance, not one national address matcher.
- GOV.UK: https://www.gov.uk/find-your-local-councillors — direct postcode council/councillor lookup.
- France Service Public: https://lannuaire.service-public.gouv.fr/navigation/mairie — municipality list with location/address/postcode filtering, French; official listed page, no individual lookup tested.
- Australia NSW: https://www.olg.nsw.gov.au/public/find-your-local-council — map search valid NSW address/postcode, local council contact. NSW only.
- Australia Victoria: https://findelectorate.parliament.vic.gov.au/ — previously referenced official area map; Victoria only, not a national matcher; verify council.
- Canada British Columbia: https://www.civicinfo.bc.ca/directories — BC government candidates’ guide refers visitors to CivicInfo BC for municipal contact details (https://www2.gov.bc.ca/assets/gov/british-columbians-our-governments/local-governments/governance-powers/candidates_guide_to_local_elections.pdf). BC only, named-municipality directory, not government-hosted or an address matcher. Direct HTTP 200, directory content present. Ontario’s official list was indexed but direct retrieval returned HTTP 403; withheld pending verification.
- New Zealand: https://www.lgc.govt.nz/about-us/about-local-government-in-new-zealand/ — government's Local Government Commission links to Statistics NZ geographic boundary viewer, not direct individual contact match.

Official-source search results verified on review date. Direct GET returned HTTP 200 for all seven published links; no individual lookup tested. No personal or test resident addresses submitted. Missing-country/region fallback explains how to find a municipality's official site, library or clerk and suggest a public contact. No new analytics or country aggregation. Existing Cloudflare aggregate traffic/security metrics are not evidence of participation or location accuracy.

## Expansion — 30 December 2026

Four additional directly reachable official starting points, with no resident address submitted:

- Ireland: https://www.localgov.ie/find-my-local-authority — Local Government Ireland; map or county selection, 31 local authorities' public office details; not an individual councillor or precise address match.
- Netherlands: https://organisaties.overheid.nl/Gemeenten/ — ministry-published Register of Government Organizations, alphabetical municipalities (Dutch); verify responsible office and elected contact separately.
- South Africa: https://www.gov.za/about-government/contact-directory/provincial-local-government — official government directory, select province/municipality; broad directory, not an address/constituency matcher.
- Australia, Queensland: https://www.dlgwv.qld.gov.au/local-government/for-the-community/local-government-directory/search-the-local-government-directory — official state directory lists 77 local government areas and a Search by Address option. Queensland only; confirm elected contact.

Direct GET HTTP 200 for all four; not a guarantee of current individual contacts, accessible external interactions, or exact location matches. Singapore's government LifeSG town-council locator identifies nearby estate-service offices, not necessarily the jurisdiction or an elected municipal representative; withhold from generic local lookup. Portugal's official municipal portal returned HTTP 503; withhold pending verification. The quick lookup now has 11 routes across nine countries (Australia and Canada remain partial state/province coverage). All eleven quick routes also appear at the advanced local level, avoiding misleading no-result states; previously listed national and regional sources remain available. No individual contacts imported, requests with user location, collection, storage or outreach. Public suggestions remain user-identified until reviewed.

## Regional expansion and compact area selector — 30 December 2026

Four additional official starting points returned direct HTTP 200:
- Western Australia: https://www.mycouncil.wa.gov.au/ — official council map/profiles; linked by https://www.wa.gov.au/organisation/local-government/my-council. Confirm elected contact separately.
- Northern Territory: https://nt.gov.au/community/local-councils-remote-communities-and-homelands/find-your-council — official municipal, shire and regional council/local authority guidance. Not an address matcher; some areas have no council arrangements.
- ACT: https://www.parliament.act.gov.au/members/find — official suburb-to-electorate/member directory. The ACT has no municipal councils; the Assembly combines territory and local responsibilities (https://www.parliament.act.gov.au/visit-and-learn/learn/resources/tx/three-levels, HTTP 200). Listed as local and territory starting point, explicitly not a council.
- Québec: https://www.quebec.ca/gouvernement/portrait-quebec/repertoire-municipalites — official French municipal/other territory directory, informational entries maintained by municipalities; confirm current elected office.

Alberta's government landing page (https://www.alberta.ca/find-a-municipal-official) and dataset description returned HTTP 200, but the linked Search officials application returned HTTP 401 without user details; withhold pending usable source verification. SA government-recommended map and council links returned 403; Tasmania directory 503. Neither proves those services inaccessible to residents. No location inputs or contact records acquired. Fifteen quick starting points across nine countries; Australia six state/territory choices and Canada two provinces, partial coverage. Conditional state/province selector appears only for these countries and shows one matching route; missing areas have explicit fallback. No selection transmitted/persisted; all fifteen links remain visible without JavaScript or if enhancement blocked. Advanced government levels remain country-based and all fifteen routes mirrored.
