# Maintaining the World atlas

The production URL is [World](https://almatter.github.io/IsekaiHell/World/). The site is static. It loads a snapshot of public World Lore and uses the builder archive for secondary entries.

## Refreshing the lore

Download the public Google Docs edit page as HTML source and run `node tools/import-world.cjs path/to/world.html` from the repository root. The importer reads text from the known public tabs. Google can change the document format. Review the diff of World/library.js before publishing, especially after tab reorganization. Only publish information intended for the public atlas.

## Adding places

Location and Capital headings in imported national chapters become directory records automatically. For headings with no prefix, add their exact title to the anchors object in World/locations.js. For new standalone material, append a record to the additions array after its mapping step, for example

```js
additions.push({
  name: 'Example village', country: 'ryke', type: 'Settlement',
  parent: 'Sadek County', x: 611, y: 413,
  lines: ['Approved description.'], tags: ['Agriculture']
})
```

Use a unique name. The map uses coordinates from the original 918 by 848 image, increasing rightward and downward. Omit both coordinates to group a place at its parent. Local landmark offsets are in World/local.js. Verify the point is inside its intended country and that the source link opens the correct tab. New entries are indexed into search, Discover and Origins on page load. Tags and types populate filter choices. Current country outlines are encoded separately in survey.png.

Season defaults use New York calendar months. Temperatures, weather descriptions and terrain are estimates. The illustration sheet orders its nine scenes by the country IDs in atlas.js. All geographic placements remain provisional.


## Illustrated galleries

Export the public World Lore document as DOCX and extract its word/media folder. With sharp available to Node, run `node tools/import-art.cjs path/to/media` from the repository root. The reviewed associations in tools/world-art.json use SHA-256 hashes so renumbered files keep their captions. Review the importer report for new images, compare their surrounding paragraphs and credits in the source, and add associations under exact atlas names. Include a person field matching the biography heading for portraits. World holds the map notes gallery. Skip missing-image placeholders. Publish the generated World/art.js and World/art/ together.
