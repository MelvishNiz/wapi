# [1.8.0](https://github.com/MelvishNiz/wapi/compare/v1.7.0...v1.8.0) (2026-12-03)


### Bug Fixes

* **panel:** single-scroll modals with fixed header ([e55d546](https://github.com/MelvishNiz/wapi/commit/e55d546142589b39da7bb6510d093fcf2bacff08))


### Features

* **bot:** restrict commands to groups and add builtin /help ([4e5e19d](https://github.com/MelvishNiz/wapi/commit/4e5e19d90ad2c71c607c084c9e8d5c60a00a1e30))

# [1.7.0](https://github.com/MelvishNiz/wapi/compare/v1.6.0...v1.7.0) (2026-12-02)


### Bug Fixes

* **panel:** keep pairing code boxes within card ([cd1bb13](https://github.com/MelvishNiz/wapi/commit/cd1bb1353af067ef39162842fd69c8242aa9c776))


### Features

* **dashboard:** replace bot commands card with combos ([61cc6f1](https://github.com/MelvishNiz/wapi/commit/61cc6f14436f72d174c51294a6a899df41be3bfb))
* **sessions:** allow renaming session display name ([1519e7f](https://github.com/MelvishNiz/wapi/commit/1519e7f2e3d48b551eade511c3ce60a2fb0c5bd4))

# [1.6.0](https://github.com/MelvishNiz/wapi/compare/v1.5.0...v1.6.0) (2026-12-02)


### Features

* **api-keys:** allow editing key expiry ([507f2f6](https://github.com/MelvishNiz/wapi/commit/507f2f6a447d082aad2b8dd6c3a106aca34ba23b))

# [1.5.0](https://github.com/MelvishNiz/wapi/compare/v1.4.0...v1.5.0) (2026-12-02)


### Features

* **lib:** add send throttle and combo session picker ([010063b](https://github.com/MelvishNiz/wapi/commit/010063b63ec98833d6bc99ab47852072c83d3f23))
* **panel:** manage sessions and combos with routed pages ([46a95d6](https://github.com/MelvishNiz/wapi/commit/46a95d6c77fce06226b61a30e29395659112bc51))
* **session:** support multiple WhatsApp sessions grouped into combos ([c45c420](https://github.com/MelvishNiz/wapi/commit/c45c420f8bd958e7b48c4d206c6d36d339f2fdec))

# [1.4.0](https://github.com/MelvishNiz/wapi/compare/v1.3.0...v1.4.0) (2026-12-01)


### Bug Fixes

* **ci:** adjust release workflow and ci check ([18ac4c2](https://github.com/MelvishNiz/wapi/commit/18ac4c213e1c4bf92ebf0680de33e9d07cd9ccfe))


### Features

* **session:** migration file session to database sqlite ([d1b209b](https://github.com/MelvishNiz/wapi/commit/d1b209bf1deceaae22d0dce7fb5aaf8cb37cd612))
* **ui:** new ui and adjust docker ([b29e2ff](https://github.com/MelvishNiz/wapi/commit/b29e2ff862c9592fbd4d7533862f420bdeefe302))

# [1.3.0](https://github.com/MelvishNiz/wapi/compare/v1.2.0...v1.3.0) (2026-12-01)


### Features

* **baileys:** update version and fix startup ([4f1617c](https://github.com/MelvishNiz/wapi/commit/4f1617c61182d2e2bb704b8013305d12d8b13564))

# [1.2.0](https://github.com/MelvishNiz/wapi/compare/v1.1.0...v1.2.0) (2026-05-16)


### Features

* update API endpoints to use consistent path structure and remove unused StreamController ([de63f44](https://github.com/MelvishNiz/wapi/commit/de63f448fef5eadd1caf9794fe317c4a0a80c392))

# [1.1.0](https://github.com/MelvishNiz/wapi/compare/v1.0.0...v1.1.0) (2026-05-16)


### Features

* refactor panel API integration and enhance Docker support with runtime configuration ([2caa859](https://github.com/MelvishNiz/wapi/commit/2caa8598ec670f9b3e73b11788eb139490621788))

# 1.0.0 (2026-05-16)


### Bug Fixes

* **admin:** allow self-sent messages for admin whitelist check ([9fc826f](https://github.com/MelvishNiz/wapi/commit/9fc826f55fbb3fdfd7edb875f807b7bdbdfbb3b4))
* **dependencies:** update baileys to version 7.0.0-rc.9 ([e1e26a4](https://github.com/MelvishNiz/wapi/commit/e1e26a4fb0b2b2c8fa84e4489268ca628cf31075))
* **dependencies:** update baileys to version 7.0.0-rc10 ([036a718](https://github.com/MelvishNiz/wapi/commit/036a718ae27d8fde070ff7576263f96dbb2c5db9))
* **font:** wrong font path ([0834b6c](https://github.com/MelvishNiz/wapi/commit/0834b6c9dd26c34a1002ec3a449bd1fc3895b00a))
* **openapi:** update excluded paths to include /bot-commands ([242767a](https://github.com/MelvishNiz/wapi/commit/242767aacd8c794c0afd299f195a3fccab07d7e5))
* **phone:** change validate phone number function ([4593a06](https://github.com/MelvishNiz/wapi/commit/4593a0670c758a349f4420cbacead991a1b92c7b))


### Features

* add Docker support with workflows, Dockerfile, and docker-compose configurations ([c87ce3d](https://github.com/MelvishNiz/wapi/commit/c87ce3dff3a85982092fd971bf1fc6defc1c488f))
* add group bot service with command management and webhook execution ([84af16b](https://github.com/MelvishNiz/wapi/commit/84af16b696cbc241c00301512554a43a7715f92b))
* **admin:** add ADMIN_WHITELIST support for group message handling ([e0ba8eb](https://github.com/MelvishNiz/wapi/commit/e0ba8eb0b3afcc32f4176e34c9254bf3993df878))
* **api:** add endpoint to send messages to WhatsApp groups ([0ed47ee](https://github.com/MelvishNiz/wapi/commit/0ed47eec68072be7f1e2634fee7e9f995e24e675))
* **baileys:** enhance message handling with new timestamp and command processing functions ([d42f346](https://github.com/MelvishNiz/wapi/commit/d42f346a1412ec22f7ee9d8c45904449878637b9))
* **google-contact:** add google contact ([7bc7ff1](https://github.com/MelvishNiz/wapi/commit/7bc7ff1c4ce1b4b33f47c74e7d4e94254e779eaa))
* Implement WhatsApp pairing code functionality and remove Google Contacts integration ([e4ea74f](https://github.com/MelvishNiz/wapi/commit/e4ea74f2e0a98cb83436cfc769357ce251a4dd66))
* **send-message:** add support send document ([8cf2464](https://github.com/MelvishNiz/wapi/commit/8cf24643e865e9d5fddf9e7e55339f337de971ca))
