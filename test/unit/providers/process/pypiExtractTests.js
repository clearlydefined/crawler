// Copyright (c) Microsoft Corporation and others. Licensed under the MIT license.
// SPDX-License-Identifier: MIT

const chai = require('chai')
const expect = chai.expect
const extract = require('../../../../providers/process/pypiExtract')
const SourceSpec = require('../../../../lib/sourceSpec')
const Request = require('../../../../ghcrawler').request
const sinon = require('sinon')

describe('pypiExtract schema version', () => {
  let extractor

  beforeEach(() => {
    extractor = extract({}, sinon.stub().returns(null))
  })

  it('builds the documentKey from the current _schemaVersion', () => {
    const request = new Request('pypi', 'cd:/pypi/pypi/-/aiohttp/3.14.5')
    expect(extractor.getUrnFor(request)).to.equal('urn:pypi:pypi:-:aiohttp:revision:3.14.5:tool:clearlydefined:1.5.0')
  })

  it('stamps the schema and tool versions on the document', async () => {
    const request = new Request('pypi', 'cd:/pypi/pypi/-/aiohttp/3.14.5')
    request.document = { _metadata: { links: {} }, location: '/tmp/unused' }
    extractor.isProcessing = () => true
    extractor._addSummaryInfo = async () => {}
    extractor._addFiles = async () => {}
    extractor._createDocument = async () => {}
    extractor.addLocalToolTasks = () => {}
    await extractor.handle(request)
    expect(request.document._metadata.links.self.href).to.equal(
      'urn:pypi:pypi:-:aiohttp:revision:3.14.5:tool:clearlydefined:1.5.0'
    )
    expect(request.document._metadata.schemaVersion).to.equal('1.5.0')
    expect(request.document._metadata.toolVersion).to.equal('1.3.0')
  })
})

describe('pypiExtract source discovery', () => {
  it('handles no tags in GitHub', async () => {
    const finder = sinon.stub().callsFake(() => null)
    const extractor = extract({}, finder)
    const sourceLocation = await extractor._discoverSource('13', {})
    expect(sourceLocation).to.be.null
  })

  it('handles one tag in GitHub', async () => {
    const finder = sinon.stub().callsFake(sourceDiscovery())
    const extractor = extract({}, finder)
    const manifest = createManifest('http://bug')
    const sourceLocation = await extractor._discoverSource('13', manifest)
    expect(sourceLocation.revision).to.eq('42')
    expect(sourceLocation.name).to.eq('bug')
  })

  it('handles manifest urls in the right order', async () => {
    const finder = sinon.stub().callsFake(sourceDiscovery())
    const extractor = extract({}, finder)
    const manifest = createManifest(null, 'http://download', 'http://package')
    const sourceLocation = await extractor._discoverSource('13', manifest)
    expect(sourceLocation.revision).to.eq('42')
    expect(sourceLocation.name).to.eq('download')
  })
})

function sourceDiscovery() {
  return (_version, candidates) => {
    return githubResults[candidates[0]]
  }
}

const githubResults = {
  'http://bug': createSourceSpec('bug'),
  'http://doc': createSourceSpec('doc'),
  'http://download': createSourceSpec('download'),
  'http://home': createSourceSpec('home'),
  'http://package': createSourceSpec('package'),
  'http://project': createSourceSpec('project'),
  'http://release': createSourceSpec('release')
}

function createManifest(bugtrack_url, docs_url, download_url, home_page, package_url, project_url, release_url) {
  return { info: { bugtrack_url, docs_url, download_url, home_page, package_url, project_url, release_url } }
}

function createSourceSpec(repo, revision) {
  return new SourceSpec('git', 'github', 'testorg', repo, revision || '42')
}
