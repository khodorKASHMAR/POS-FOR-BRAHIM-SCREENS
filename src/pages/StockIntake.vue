<template>
  <div class="stock-page">
    <div class="stock-atmosphere" aria-hidden="true" />
    <TopBar />

    <div class="stock-shell" :dir="state.dir">
      <header class="stock-hero">
        <div class="stock-hero__brand">
          <span class="stock-hero__orb">
            <v-icon size="24">mdi-truck-delivery-outline</v-icon>
          </span>
          <div>
            <h1>{{ $t('stockIntake') }}</h1>
            <p>{{ $t('stockIntakeSubtitle') }}</p>
          </div>
        </div>

        <div class="stock-hero__controls">
          <div v-if="activeTab === 'receive'" class="stock-kpis">
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('itemsCount') }}</span>
              <strong class="stock-kpi__val">{{ draftLines.length }}</strong>
            </div>
            <span class="stock-kpi__sep" />
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('totalUnits') }}</span>
              <strong class="stock-kpi__val">{{ totalDraftUnits }}</strong>
            </div>
            <span class="stock-kpi__sep" />
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('estimatedCostUsd') }}</span>
              <strong class="stock-kpi__val">${{ totalDraftCostUsd.toFixed(2) }}</strong>
            </div>
          </div>
          <div v-else class="stock-kpis">
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('historyBatchesTotal') }}</span>
              <strong class="stock-kpi__val">{{ historyPagination.totalItems || 0 }}</strong>
            </div>
            <span class="stock-kpi__sep" />
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('historyAvailableUnits') }}</span>
              <strong class="stock-kpi__val">{{ historyAvailableUnits }}</strong>
            </div>
            <span class="stock-kpi__sep" />
            <div class="stock-kpi">
              <span class="stock-kpi__label">{{ $t('historyDepleted') }}</span>
              <strong class="stock-kpi__val" :class="{ 'stock-kpi__val--warn': historyDepletedCount > 0 }">
                {{ historyDepletedCount }}
              </strong>
            </div>
          </div>

          <div class="stock-tabs" role="tablist">
            <button
              type="button"
              class="stock-tab"
              :class="{ active: activeTab === 'receive' }"
              @click="activeTab = 'receive'"
            >
              <v-icon size="17">mdi-playlist-plus</v-icon>
              <span>{{ $t('receiveStockTab') }}</span>
              <span v-if="draftLines.length" class="stock-tab__badge">{{ draftLines.length }}</span>
            </button>
            <button
              type="button"
              class="stock-tab"
              :class="{ active: activeTab === 'history' }"
              @click="switchToHistory"
            >
              <v-icon size="17">mdi-history</v-icon>
              <span>{{ $t('stockHistoryTab') }}</span>
            </button>
          </div>
        </div>
      </header>

      <!-- TAB 1: RECEIVE — search dropdown (no catalog cards) -->
      <section v-if="activeTab === 'receive'" class="stock-receive">
        <div class="stock-card stock-card--compact">
          <div class="stock-card__head">
            <div class="stock-card__title">
              <v-icon size="17" color="#197783">mdi-tune-variant</v-icon>
              <span>{{ $t('batchDefaults') }}</span>
            </div>
          </div>
          <div class="stock-defaults-grid">
            <div class="stock-field">
              <label>{{ $t('supplierName') }} <small>({{ $t('optional') }})</small></label>
              <input
                v-model="batchHeader.supplierName"
                type="text"
                :placeholder="$t('placeholderSupplier')"
                class="stock-input"
              />
            </div>
            <div class="stock-field stock-field--rate">
              <label>{{ $t('buyingRate') }}</label>
              <input
                v-model.number="batchHeader.buyingRate"
                type="number"
                min="1"
                dir="ltr"
                class="stock-input stock-input--centered"
              />
            </div>
          </div>
        </div>

        <div class="stock-card stock-card--grow">
          <div class="scan-bar">
            <div class="scan-bar__field">
              <v-icon class="scan-bar__lead" size="20" color="#197783">mdi-magnify</v-icon>
              <PosAutocomplete
                :key="searchKey"
                v-model="selectedCatalogItem"
                :placeholder="$t('searchItemToAdd')"
                :items="itemOptions"
                :item-title="itemName"
                item-value="id"
                return-object
                :loading="itemLoading"
                :loading-more="loadingMoreItems"
                :has-more="hasMoreItems"
                :no-data-text="$t('noAutocompleteResults')"
                :disabled="savingBatch"
                :lock-on-select="false"
                clear-on-select
                class="scan-bar__ac"
                @update:search="onItemSearch"
                @load-more="loadMoreItems"
              >
                <template #item="{ item }">
                  <span class="ac-option">
                    <span class="ac-thumb">
                      <img v-if="itemImageSrc(item)" :src="itemImageSrc(item)" alt="" />
                      <span v-else>{{ itemInitial(item) }}</span>
                    </span>
                    <span class="ac-text">
                      <strong>{{ itemName(item) }}</strong>
                    </span>
                  </span>
                </template>
              </PosAutocomplete>
            </div>
            <button type="button" class="scan-bar__btn" :disabled="savingBatch" @click="barcodeDialog = true">
              <v-icon size="20">mdi-barcode-scan</v-icon>
              <span>{{ $t('scanBarcode') }}</span>
            </button>
            <button
              type="button"
              class="scan-bar__btn scan-bar__btn--accent"
              :disabled="savingBatch"
              @click="openNewItemDialog"
            >
              <v-icon size="20">mdi-plus</v-icon>
              <span>{{ $t('addNewItem') }}</span>
            </button>
          </div>

          <div class="manifest-head">
            <h2>
              <v-icon size="18">mdi-clipboard-list-outline</v-icon>
              {{ $t('intakeManifest') }}
              <span class="count-pill">{{ draftLines.length }}</span>
            </h2>
            <button v-if="draftLines.length" type="button" class="text-link" :disabled="savingBatch" @click="clearBatch">
              <v-icon size="16">mdi-broom</v-icon>
              {{ $t('clear') }}
            </button>
          </div>

          <div v-if="!draftLines.length" class="stock-empty">
            <span class="stock-empty__orb">
              <v-icon size="28">mdi-package-variant-plus</v-icon>
            </span>
            <strong>{{ $t('noItemsAddedYet') }}</strong>
            <p>{{ $t('stockAddHint') }}</p>
          </div>

          <template v-else>
            <div class="stock-lines-wrap">
              <div class="stock-lines-table">
                <div class="stock-lines-head" role="row">
                  <span class="stock-col-label stock-col-label--start">{{ $t('item') }}</span>
                  <span class="stock-col-label">{{ $t('quantity') }}<i class="stock-required-mark">*</i></span>
                  <span class="stock-col-label">{{ $t('buyingPrice') }}<i class="stock-required-mark">*</i></span>
                  <span class="stock-col-label stock-col-label--spacer" aria-hidden="true" />
                  <span class="stock-col-label stock-col-label--spacer" aria-hidden="true" />
                </div>

                <div
                  v-for="(line, idx) in draftLines"
                  :key="line.itemId"
                  class="stock-line"
                  role="row"
                >
                  <div class="stock-line__left">
                    <button
                      v-if="itemImageSrc(line)"
                      type="button"
                      class="stock-line__photo stock-line__photo--clickable"
                      :aria-label="$t('viewImage')"
                      @click.stop="openImagePreview(itemImageSrc(line), line.itemName)"
                    >
                      <img :src="itemImageSrc(line)" alt="" />
                      <span class="stock-line__photo-hint" aria-hidden="true">
                        <v-icon size="14">mdi-magnify-plus</v-icon>
                      </span>
                    </button>
                    <span v-else class="stock-line__photo">
                      {{ itemInitial({ nameEn: line.itemName, nameAr: line.itemName }) }}
                    </span>
                    <div class="stock-line__meta">
                      <strong>{{ line.itemName }}</strong>
                    </div>
                  </div>

                  <div
                    class="quantity-controls"
                    :class="{ 'is-invalid': isLineQtyInvalid(line) }"
                    :aria-label="$t('quantity')"
                  >
                    <button
                      type="button"
                      class="quantity-btn"
                      :aria-label="$t('quantity')"
                      @click="line.quantity = Math.max(1, Number(line.quantity || 1) - 1)"
                    >
                      <v-icon size="18">mdi-minus</v-icon>
                    </button>
                    <input
                      type="text"
                      inputmode="numeric"
                      class="quantity-value"
                      dir="ltr"
                      :aria-label="$t('quantity')"
                      :value="line.quantity ?? ''"
                      @input="onLineQtyInput(line, $event)"
                    />
                    <button
                      type="button"
                      class="quantity-btn"
                      :aria-label="$t('quantity')"
                      @click="line.quantity = Number(line.quantity || 0) + 1"
                    >
                      <v-icon size="18">mdi-plus</v-icon>
                    </button>
                  </div>

                  <input
                    v-model.number="line.buyingPrice"
                    type="number"
                    min="0"
                    :step="isDollarCurrency(line.buyingCurrency) ? 0.01 : 1"
                    placeholder="0"
                    class="stock-input buy-price-input"
                    :class="{ 'is-invalid': isLinePriceInvalid(line) }"
                    :aria-label="$t('buyingPrice')"
                  />
                  <button
                    type="button"
                    class="currency-chip"
                    :aria-label="$t('buyingPrice')"
                    @click="toggleLineCurrency(line)"
                  >
                    {{ isDollarCurrency(line.buyingCurrency) ? '$' : 'LBP' }}
                  </button>

                  <button
                    type="button"
                    class="stock-remove-btn"
                    :title="$t('remove')"
                    :aria-label="$t('remove')"
                    @click="removeLine(idx)"
                  >
                    <v-icon size="16">mdi-trash-can-outline</v-icon>
                  </button>
                </div>
              </div>
            </div>

            <footer class="stock-footer">
              <div class="stock-summary-pill">
                <span>{{ $t('estimatedCostUsd') }}:</span>
                <strong>${{ totalDraftCostUsd.toFixed(2) }}</strong>
              </div>
              <div class="stock-footer__actions">
                <button type="button" class="stock-btn stock-btn--soft" :disabled="savingBatch" @click="clearBatch">
                  {{ $t('clear') }}
                </button>
                <button type="button" class="stock-btn stock-btn--primary" :disabled="savingBatch" @click="submitBatch">
                  <v-progress-circular v-if="savingBatch" indeterminate size="15" width="2" />
                  <v-icon v-else size="17">mdi-check-circle-outline</v-icon>
                  <span>{{ $t('saveStockBatch') }}</span>
                </button>
              </div>
            </footer>
          </template>
        </div>
      </section>

      <!-- TAB 2: STOCK HISTORY -->
      <section v-else class="stock-history-wrap">
        <div class="stock-card">
          <div class="stock-filters-grid stock-filters-grid--history">
            <div class="stock-field">
              <label>{{ $t('supplierName') }}</label>
              <input
                v-model="historyFilters.supplier"
                type="text"
                :placeholder="$t('placeholderSupplier')"
                class="stock-input"
                @keyup.enter="loadHistory(0)"
              />
            </div>
            <div class="stock-field">
              <label>{{ $t('fromDate') }}</label>
              <PosDateInput
                v-model="historyFilters.fromDate"
                :placeholder="$t('selectDatePlaceholder')"
                @update:modelValue="loadHistory(0)"
              />
            </div>
            <div class="stock-field">
              <label>{{ $t('toDate') }}</label>
              <PosDateInput
                v-model="historyFilters.toDate"
                :placeholder="$t('selectDatePlaceholder')"
                @update:modelValue="loadHistory(0)"
              />
            </div>
          </div>

          <div class="stock-filters-bar stock-filters-bar--end">
            <div class="stock-footer__actions">
              <button type="button" class="stock-btn stock-btn--soft" @click="resetHistoryFilters">
                {{ $t('reset') }}
              </button>
              <button type="button" class="stock-btn stock-btn--primary" @click="loadHistory(0)">
                <v-icon size="16">mdi-magnify</v-icon>
                <span>{{ $t('search') }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="stock-card">
          <div v-if="historyLoading" class="stock-empty">
            <v-progress-circular indeterminate color="#197783" size="34" width="3" />
            <span>{{ $t('loading') }}</span>
          </div>

          <div v-else-if="!historyRows.length" class="stock-empty">
            <span class="stock-empty__orb">
              <v-icon size="30">mdi-clipboard-text-search-outline</v-icon>
            </span>
            <strong>{{ $t('noSuppliesFound') }}</strong>
          </div>

          <div v-else class="supply-list">
            <article
              v-for="row in historyRows"
              :key="row.id"
              class="supply-card"
              :class="{ 'supply-card--depleted': Number(row.totalAvailable || 0) <= 0 }"
            >
              <div class="supply-card__lead">
                <div class="supply-card__meta">
                  <strong>{{ row.supplierName || $t('noSupplier') }}</strong>
                  <span>{{ formatDate(row.intakeDate) }}</span>
                </div>
              </div>

              <div class="supply-card__stats">
                <span class="supply-stat">
                  <small>{{ $t('itemsCount') }}</small>
                  <strong>{{ row.lineCount ?? 0 }}</strong>
                </span>
                <span
                  class="qty-pill"
                  :class="{
                    'qty-pill--danger': Number(row.totalAvailable || 0) < 0,
                    'qty-pill--warn': Number(row.totalAvailable || 0) === 0
                  }"
                >
                  {{ row.totalAvailable ?? 0 }} / {{ row.totalUnits ?? 0 }}
                </span>
                <span class="supply-stat">
                  <small>{{ $t('estimatedCostUsd') }}</small>
                  <strong>${{ Number(row.estimatedCostUsd || 0).toFixed(2) }}</strong>
                </span>
              </div>

              <div class="row-actions">
                <button type="button" class="row-btn" :title="$t('viewSupply')" @click="openSupplyViewer(row)">
                  <v-icon size="16">mdi-eye-outline</v-icon>
                </button>
                <button
                  type="button"
                  class="row-btn row-btn--danger"
                  :title="$t('deleteSupply')"
                  :disabled="row.anyUsedInReceipt"
                  @click="deleteSupplyRow(row.id)"
                >
                  <v-icon size="16">mdi-trash-can-outline</v-icon>
                </button>
              </div>
            </article>
          </div>

          <div v-if="historyPagination.totalPages > 1" class="stock-pagination">
            <button
              type="button"
              class="stock-btn stock-btn--soft"
              :disabled="historyPagination.currentPage <= 0"
              @click="loadHistory(historyPagination.currentPage - 1)"
            >
              {{ $t('previous') }}
            </button>
            <span>{{ historyPagination.currentPage + 1 }} / {{ historyPagination.totalPages }}</span>
            <button
              type="button"
              class="stock-btn stock-btn--soft"
              :disabled="historyPagination.currentPage + 1 >= historyPagination.totalPages"
              @click="loadHistory(historyPagination.currentPage + 1)"
            >
              {{ $t('next') }}
            </button>
          </div>
        </div>
      </section>
    </div>

    <!-- Supply lines dialog -->
    <v-dialog v-model="supplyViewer.open" max-width="860" @after-leave="onSupplyViewerClosed">
      <!-- direction:ltr on shell keeps scrollbar on the right; content restores state.dir -->
      <div class="stock-modal stock-modal--wide stock-modal--scroll" dir="ltr">
        <header class="stock-modal__head" :dir="state.dir">
          <div>
            <h3>{{ $t('viewSupply') }}</h3>
            <p v-if="supplyViewer.supply" class="stock-modal__sub">
              {{ supplyViewer.supply.supplierName || $t('noSupplier') }}
              · {{ formatDate(supplyViewer.supply.intakeDate) }}
            </p>
          </div>
          <button type="button" class="stock-modal__close" @click="supplyViewer.open = false">
            <v-icon size="18">mdi-close</v-icon>
          </button>
        </header>
        <div class="stock-modal__body" :dir="state.dir">
          <div v-if="supplyViewer.loading" class="stock-empty stock-empty--compact">
            <v-progress-circular indeterminate color="#197783" size="28" width="3" />
            <span>{{ $t('loading') }}</span>
          </div>
          <template v-else-if="supplyViewer.supply">
            <div class="supply-header-card">
              <div class="supply-header-card__top">
                <strong>{{ $t('stockSupplyHeader') }}</strong>
                <span>{{ $t('stockSupplyHeaderHint') }}</span>
              </div>
              <div class="supply-header-card__grid">
                <div class="stock-field">
                  <label>{{ $t('supplierName') }}</label>
                  <div class="stock-supplier-input" role="group" :aria-label="$t('supplierName')">
                    <span class="stock-supplier-input__glyph">
                      <v-icon size="18">mdi-truck-outline</v-icon>
                    </span>
                    <input
                      v-model="supplyHeaderForm.supplierName"
                      type="text"
                      class="stock-input stock-supplier-input__field"
                      :placeholder="$t('placeholderSupplier')"
                    />
                  </div>
                </div>
                <div class="stock-field">
                  <label>{{ $t('intakeDate') }}</label>
                  <PosDateInput
                    v-model="supplyHeaderForm.intakeDate"
                    :placeholder="$t('selectDatePlaceholder')"
                  />
                </div>
                <div class="stock-field">
                  <label>{{ $t('intakeTime') }}</label>
                  <PosTimeInput
                    v-model="supplyHeaderForm.intakeTime"
                    :placeholder="$t('selectTimePlaceholder')"
                  />
                </div>
              </div>
              <div class="supply-header-card__actions">
                <button
                  type="button"
                  class="stock-btn stock-btn--primary"
                  :disabled="supplyHeaderForm.saving"
                  @click="saveSupplyHeader"
                >
                  <v-progress-circular v-if="supplyHeaderForm.saving" indeterminate size="15" width="2" />
                  <span>{{ $t('save') }}</span>
                </button>
              </div>
            </div>

            <div v-if="supplyViewer.linesLoading && !supplyViewer.lines.length" class="stock-empty stock-empty--compact">
              <v-progress-circular indeterminate color="#197783" size="28" width="3" />
              <span>{{ $t('loading') }}</span>
            </div>
            <div v-else-if="!supplyViewer.lines.length" class="stock-empty stock-empty--compact">
              <strong>{{ $t('noItemsAddedYet') }}</strong>
            </div>
            <div v-else class="stock-table-wrap">
            <table class="stock-table">
              <thead>
                <tr>
                  <th>{{ $t('item') }}</th>
                  <th>{{ $t('availableQty') }} / {{ $t('baseQty') }}</th>
                  <th>{{ $t('buyingPrice') }}</th>
                  <th>{{ $t('buyingRate') }}</th>
                  <th>{{ $t('actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="line in supplyViewer.lines"
                  :key="line.id"
                  :class="{ 'row-negative': line.availableQuantity < 0 }"
                >
                  <td>
                    <div class="cell-item cell-item--with-photo">
                      <button
                        v-if="itemImageSrc({ image: line.itemImage })"
                        type="button"
                        class="stock-line__photo stock-line__photo--sm stock-line__photo--clickable"
                        :aria-label="$t('viewImage')"
                        @click.stop="
                          openImagePreview(
                            itemImageSrc({ image: line.itemImage }),
                            line.itemName
                          )
                        "
                      >
                        <img :src="itemImageSrc({ image: line.itemImage })" alt="" />
                        <span class="stock-line__photo-hint" aria-hidden="true">
                          <v-icon size="12">mdi-magnify-plus</v-icon>
                        </span>
                      </button>
                      <span v-else class="stock-line__photo stock-line__photo--sm">
                        {{ itemInitial({ nameEn: line.itemName, nameAr: line.itemName }) }}
                      </span>
                      <div>
                        <strong>{{ line.itemName }}</strong>
                        <small v-if="line.usedInReceipt" class="used-badge">{{ $t('usedInReceiptBadge') }}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      class="qty-pill"
                      :class="{
                        'qty-pill--danger': line.availableQuantity < 0,
                        'qty-pill--warn': line.availableQuantity === 0
                      }"
                    >
                      {{ line.availableQuantity }} / {{ line.baseQuantity }}
                    </span>
                  </td>
                  <td>{{ formatMoney(line.buyingPrice, line.buyingCurrency) }}</td>
                  <td>{{ Number(line.buyingRate ?? 0).toLocaleString('en-US') }}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="row-btn" :title="$t('edit')" @click="openEditModal(line)">
                        <v-icon size="16">mdi-pencil-outline</v-icon>
                      </button>
                      <button
                        type="button"
                        class="row-btn row-btn--danger"
                        :title="$t('delete')"
                        :disabled="line.usedInReceipt"
                        @click="deleteSupplyLine(line.id)"
                      >
                        <v-icon size="16">mdi-trash-can-outline</v-icon>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
            <div v-if="supplyViewerHasMore" class="supply-lines-more">
              <button
                type="button"
                class="stock-btn stock-btn--soft"
                :disabled="supplyViewer.linesLoading"
                @click="loadMoreSupplyLines"
              >
                <v-progress-circular v-if="supplyViewer.linesLoading" indeterminate size="15" width="2" />
                <span>{{ $t('loadMore') }}</span>
              </button>
            </div>
            </div>
          </template>
        </div>
      </div>
    </v-dialog>

    <!-- Edit Batch Modal -->
    <v-dialog v-model="editModal.open" max-width="560">
      <div class="stock-modal" :dir="state.dir">
        <header class="stock-modal__head">
          <h3>{{ $t('editStockBatch') }}</h3>
          <button type="button" class="stock-modal__close" @click="editModal.open = false">
            <v-icon size="18">mdi-close</v-icon>
          </button>
        </header>
        <div class="stock-modal__body">
          <div class="stock-modal__grid">
            <div class="stock-field">
              <label>{{ $t('baseQty') }}</label>
              <input
                v-model.number="editModal.form.baseQuantity"
                type="number"
                :min="editModalMinBase"
                class="stock-input"
                @input="onEditModalBaseQty"
              />
              <small v-if="editModalSoldQty > 0" class="stock-qty-min">
                {{ fillTranslation($t('stockQtyMinHint'), { min: editModalMinBase, sold: editModalSoldQty }) }}
              </small>
            </div>
            <div class="stock-field">
              <label>{{ $t('availableQty') }}</label>
              <input
                :value="editModal.form.availableQuantity"
                type="number"
                class="stock-input"
                disabled
                readonly
              />
            </div>
            <div class="stock-field">
              <label>{{ $t('buyingPrice') }}</label>
              <div class="price-group" :class="{ 'is-locked': editModal.form.usedInReceipt }">
                <input
                  v-model.number="editModal.form.buyingPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  class="price-group__input"
                  :disabled="editModal.form.usedInReceipt"
                />
                <button
                  type="button"
                  class="price-group__curr"
                  :disabled="editModal.form.usedInReceipt"
                  @click="
                    editModal.form.buyingCurrency = isDollarCurrency(editModal.form.buyingCurrency)
                      ? CurrencyEnum.LBP
                      : CurrencyEnum.DOLLAR
                  "
                >
                  {{ isDollarCurrency(editModal.form.buyingCurrency) ? '$' : 'LBP' }}
                </button>
              </div>
            </div>
            <div class="stock-field">
              <label>{{ $t('buyingRate') }}</label>
              <input
                v-model.number="editModal.form.buyingRate"
                type="number"
                min="1"
                class="stock-input"
                :disabled="editModal.form.usedInReceipt"
              />
            </div>
          </div>
        </div>
        <footer class="stock-modal__foot">
          <button type="button" class="stock-btn stock-btn--soft" @click="editModal.open = false">
            {{ $t('cancel') }}
          </button>
          <button type="button" class="stock-btn stock-btn--primary" :disabled="editModal.saving" @click="saveEditModal">
            <v-progress-circular v-if="editModal.saving" indeterminate size="15" width="2" />
            <span>{{ $t('save') }}</span>
          </button>
        </footer>
      </div>
    </v-dialog>

    <ItemEditorDialog
      v-model="itemEditorOpen"
      :item="null"
      :categories="state.categories || []"
      mode="intake"
      @saved="onNewItemSaved"
    />

    <HardwareBarcodeListenDialog v-model="barcodeDialog" @scanned="onBarcodeScanned" />

    <v-dialog
      v-model="imagePreview.open"
      max-width="90vw"
      content-class="stock-image-preview-overlay"
      @click:outside="imagePreview.open = false"
    >
      <div class="stock-image-preview" :dir="state.dir">
        <button
          type="button"
          class="stock-image-preview__close"
          :aria-label="$t('cancel')"
          @click="imagePreview.open = false"
        >
          <v-icon size="18">mdi-close</v-icon>
        </button>
        <div class="stock-image-preview__frame">
          <img
            v-if="imagePreview.src"
            :src="imagePreview.src"
            :alt="imagePreview.name || ''"
            class="stock-image-preview__img"
          />
        </div>
        <p v-if="imagePreview.name" class="stock-image-preview__name">{{ imagePreview.name }}</p>
      </div>
    </v-dialog>
  </div>
</template>

<script setup>
import { computed, getCurrentInstance, onMounted, onUnmounted, ref, watch } from 'vue'
import { useState } from '../store/state'
import TopBar from '../components/TopBar.vue'
import PosAutocomplete from '../components/PosAutocomplete.vue'
import PosDateInput from '../components/PosDateInput.vue'
import PosTimeInput from '../components/PosTimeInput.vue'
import HardwareBarcodeListenDialog from '../components/HardwareBarcodeListenDialog.vue'
import ItemEditorDialog from '../components/ItemEditorDialog.vue'
import ItemService from '../services/ItemService'
import StockItemService from '../services/StockItemService'
import StockSupplyService from '../services/StockSupplyService'
import { CurrencyEnum } from '../constants/enums'
import { isDollarCurrency } from '../constants/currency'
import {
  fillTranslation,
  minBaseQuantity,
  soldQuantity,
  stockMinQuantityMessage
} from '../utils/stockQty'
import { translateApiError } from '../utils/apiError'

const PAGE_SIZE = 25
const HISTORY_PAGE_SIZE = 15

const instance = getCurrentInstance()
const $t = (k) => instance?.appContext?.config?.globalProperties?.$t?.(k) || k
const $notification = (msg, status, delay) =>
  instance?.appContext?.config?.globalProperties?.$notification?.(msg, status, delay)

const state = useState()
const activeTab = ref('receive')
const barcodeDialog = ref(false)
const itemEditorOpen = ref(false)
const imagePreview = ref({ open: false, src: '', name: '' })

function openImagePreview(src, name = '') {
  if (!src) return
  imagePreview.value = { open: true, src, name: name || '' }
}

const batchHeader = ref({
  supplierName: '',
  buyingRate: state.exchangeRate || 89500
})

const selectedCatalogItem = ref(null)
const searchKey = ref(0)
const itemOptions = ref([])
const itemLoading = ref(false)
const loadingMoreItems = ref(false)
const hasMoreItems = ref(false)
const searchPage = ref(0)
const lastSearchQuery = ref('')
const draftLines = ref([])
const savingBatch = ref(false)
let searchTimer = null

const historyLoading = ref(false)
const historyRows = ref([])
const historyPagination = ref({ currentPage: 0, totalPages: 0, totalItems: 0 })
const historyFilters = ref({
  supplier: '',
  fromDate: '',
  toDate: ''
})

const SUPPLY_LINES_PAGE_SIZE = 10

const supplyViewer = ref({
  open: false,
  loading: false,
  supply: null,
  lines: [],
  linesLoading: false,
  linesPage: 0,
  linesTotalPages: 0
})

const supplyViewerHasMore = computed(
  () => supplyViewer.value.linesPage + 1 < supplyViewer.value.linesTotalPages
)

const supplyHeaderForm = ref({
  supplierName: '',
  intakeDate: '',
  intakeTime: '',
  saving: false
})

const editModal = ref({
  open: false,
  id: null,
  saving: false,
  form: {}
})

function splitIntakeDateTime(iso) {
  if (!iso) return { date: '', time: '' }
  const raw = String(iso)
  const date = raw.slice(0, 10)
  const timePart = raw.includes('T') ? raw.split('T')[1] : ''
  const time = timePart ? timePart.slice(0, 5) : '00:00'
  return { date, time }
}

function syncSupplyHeaderForm(supply) {
  const { date, time } = splitIntakeDateTime(supply?.intakeDate)
  supplyHeaderForm.value = {
    supplierName: supply?.supplierName ?? '',
    intakeDate: date,
    intakeTime: time,
    saving: false
  }
}

function combineIntakeDateTime(dateStr, timeStr) {
  if (!dateStr) return null
  const time = (timeStr && String(timeStr).slice(0, 5)) || '00:00'
  return `${dateStr}T${time}:00`.slice(0, 19)
}

onMounted(async () => {
  if (!state.categories?.length) await state.loadCategories?.()
})

onUnmounted(() => {
  clearTimeout(searchTimer)
})

function itemName(item) {
  if (!item) return ''
  return state.lang === 'ar' ? (item.nameAr || item.nameEn || '') : (item.nameEn || item.nameAr || '')
}

function itemInitial(item) {
  return String(itemName(item) || '?').trim().slice(0, 1).toUpperCase()
}

function itemImageSrc(item) {
  const image = item?.image
  if (!image) return ''
  const s = String(image)
  if (s.startsWith('data:') || s.startsWith('http') || s.startsWith('blob:')) return s
  if (s.startsWith('/9j/')) return `data:image/jpeg;base64,${s}`
  if (s.startsWith('iVBORw0KGgo')) return `data:image/png;base64,${s}`
  return `data:image/jpeg;base64,${s}`
}

async function fetchItemPage(query, page, append) {
  if (append) loadingMoreItems.value = true
  else itemLoading.value = true
  try {
    const res = await ItemService.getUserItems({
      query: query || undefined,
      page,
      size: PAGE_SIZE
    })
    const items = res?.data?.data || []
    const pagination = res?.data?.pagination
    searchPage.value = page
    hasMoreItems.value = pagination
      ? page + 1 < pagination.totalPages
      : items.length === PAGE_SIZE
    if (append) {
      const existing = new Set(itemOptions.value.map((it) => it.id))
      itemOptions.value.push(...items.filter((it) => !existing.has(it.id)))
    } else {
      itemOptions.value = items
    }
  } catch {
    if (!append) itemOptions.value = []
    hasMoreItems.value = false
  } finally {
    itemLoading.value = false
    loadingMoreItems.value = false
  }
}

function onItemSearch(q) {
  clearTimeout(searchTimer)
  const query = (q || '').trim()
  lastSearchQuery.value = query
  if (!query) {
    itemOptions.value = []
    hasMoreItems.value = false
    searchPage.value = 0
    return
  }
  searchTimer = setTimeout(() => {
    fetchItemPage(query, 0, false)
  }, 180)
}

function loadMoreItems() {
  if (!hasMoreItems.value || loadingMoreItems.value || itemLoading.value) return
  if (!lastSearchQuery.value) return
  fetchItemPage(lastSearchQuery.value, searchPage.value + 1, true)
}

watch(selectedCatalogItem, (item) => {
  if (!item?.id) return
  addItemToBatch(item)
  selectedCatalogItem.value = null
  itemOptions.value = []
  hasMoreItems.value = false
  lastSearchQuery.value = ''
  // Remount autocomplete so the typed query is fully cleared for the next add.
  searchKey.value += 1
})

function onLineQtyInput(line, event) {
  const raw = String(event?.target?.value ?? '').replace(/[^\d]/g, '')
  event.target.value = raw
  const n = Number(raw)
  line.quantity = Number.isFinite(n) && n > 0 ? n : ''
}

const submitAttempted = ref(false)

function isBlankNumber(v) {
  return v === '' || v === null || v === undefined || Number.isNaN(Number(v))
}

function lineQtyMissing(line) {
  return isBlankNumber(line.quantity) || Number(line.quantity) <= 0
}

function linePriceMissing(line) {
  return isBlankNumber(line.buyingPrice) || Number(line.buyingPrice) < 0
}

function isLineQtyInvalid(line) {
  return submitAttempted.value && lineQtyMissing(line)
}

function isLinePriceInvalid(line) {
  return submitAttempted.value && linePriceMissing(line)
}

async function onBarcodeScanned(code) {
  if (!code) return
  try {
    const res = await ItemService.getItemByBarcode(code)
    const item = res?.data?.data
    if (item) {
      addItemToBatch(item)
    } else {
      $notification($t('itemNotFound'), 'error')
    }
  } catch {
    $notification($t('itemNotFound'), 'error')
  }
}

function addItemToBatch(item, stockOverride = null) {
  const qtyAdd = Math.max(1, Number(stockOverride?.baseQuantity || stockOverride?.quantity || 1))
  const existing = draftLines.value.find((l) => l.itemId === item.id)
  if (existing) {
    existing.quantity = Number(existing.quantity || 0) + qtyAdd
    if (!existing.image && item.image) existing.image = item.image
    if (stockOverride) {
      existing.buyingPrice = stockOverride.buyingPrice ?? existing.buyingPrice ?? ''
      existing.buyingCurrency = stockOverride.buyingCurrency ?? existing.buyingCurrency
    }
  } else {
    draftLines.value.push({
      itemId: item.id,
      itemName: itemName(item),
      image: item.image || null,
      quantity: qtyAdd,
      buyingPrice: stockOverride?.buyingPrice ?? item.buyingPrice ?? '',
      buyingCurrency: stockOverride?.buyingCurrency ?? item.buyingCurrency ?? CurrencyEnum.DOLLAR
    })
  }
}

function openNewItemDialog() {
  itemEditorOpen.value = true
}

function onNewItemSaved({ item, openingStock, createdWithStock }) {
  if (!item?.id) return
  if (createdWithStock) {
    $notification($t('itemCreated'), 'success')
    return
  }
  addItemToBatch(item, openingStock || null)
  $notification($t('newItemStagedInDraft'), 'success')
}

function removeLine(idx) {
  draftLines.value.splice(idx, 1)
}

function clearBatch() {
  draftLines.value = []
  submitAttempted.value = false
}

function toggleLineCurrency(line) {
  line.buyingCurrency = isDollarCurrency(line.buyingCurrency) ? CurrencyEnum.LBP : CurrencyEnum.DOLLAR
}

const totalDraftUnits = computed(() =>
  draftLines.value.reduce((acc, l) => acc + Math.max(0, Number(l.quantity || 0)), 0)
)

const totalDraftCostUsd = computed(() =>
  draftLines.value.reduce((acc, l) => {
    const qty = Math.max(0, Number(l.quantity || 0))
    const price = Math.max(0, Number(l.buyingPrice || 0))
    const rate = Number(batchHeader.value.buyingRate || state.exchangeRate || 1)
    const unitUsd = isDollarCurrency(l.buyingCurrency) ? price : (rate > 0 ? price / rate : 0)
    return acc + qty * unitUsd
  }, 0)
)

const historyAvailableUnits = computed(() =>
  historyRows.value.reduce((acc, row) => acc + Math.max(0, Number(row.totalAvailable || 0)), 0)
)

const historyDepletedCount = computed(() =>
  historyRows.value.filter((row) => Number(row.totalAvailable || 0) <= 0).length
)

async function submitBatch() {
  if (!draftLines.value.length || savingBatch.value) return
  submitAttempted.value = true
  if (draftLines.value.some((line) => lineQtyMissing(line) || linePriceMissing(line))) {
    $notification($t('invalidStockLine'), 'error')
    return
  }

  savingBatch.value = true
  try {
    const rate = Number(batchHeader.value.buyingRate || state.exchangeRate || 89500)
    const payload = {
      supplierName: batchHeader.value.supplierName || null,
      buyingRate: rate,
      items: draftLines.value.map((l) => ({
        itemId: l.itemId,
        quantity: Number(l.quantity),
        buyingPrice: Number(l.buyingPrice),
        buyingCurrency: l.buyingCurrency,
        buyingRate: rate
      }))
    }
    await StockItemService.saveBatch(payload)
    $notification($t('stockBatchSaved'), 'success')
    draftLines.value = []
    submitAttempted.value = false
  } catch {
    $notification($t('stockBatchSaveFailed'), 'error')
  } finally {
    savingBatch.value = false
  }
}

function switchToHistory() {
  activeTab.value = 'history'
  loadHistory(0)
}

async function loadHistory(page = 0) {
  historyLoading.value = true
  try {
    const res = await StockSupplyService.search({
      supplier: historyFilters.value.supplier || undefined,
      fromDate: historyFilters.value.fromDate || undefined,
      toDate: historyFilters.value.toDate || undefined,
      page,
      size: HISTORY_PAGE_SIZE
    })
    historyRows.value = res?.data?.data || []
    historyPagination.value = res?.data?.pagination || { currentPage: 0, totalPages: 0, totalItems: 0 }
  } catch {
    historyRows.value = []
    historyPagination.value = { currentPage: 0, totalPages: 0, totalItems: 0 }
    $notification($t('stockLoadFailed'), 'error')
  } finally {
    historyLoading.value = false
  }
}

function resetHistoryFilters() {
  historyFilters.value = { supplier: '', fromDate: '', toDate: '' }
  loadHistory(0)
}

function emptySupplyViewer(overrides = {}) {
  return {
    open: false,
    loading: false,
    supply: null,
    lines: [],
    linesLoading: false,
    linesPage: 0,
    linesTotalPages: 0,
    ...overrides
  }
}

async function fetchSupplyLines(supplyId, page, { append = false } = {}) {
  supplyViewer.value.linesLoading = true
  try {
    const res = await StockSupplyService.getLines(supplyId, {
      page,
      size: SUPPLY_LINES_PAGE_SIZE
    })
    const rows = res?.data?.data || []
    const pagination = res?.data?.pagination || {}
    supplyViewer.value.lines = append
      ? [...supplyViewer.value.lines, ...rows]
      : rows
    supplyViewer.value.linesPage = pagination.currentPage ?? page
    supplyViewer.value.linesTotalPages = pagination.totalPages ?? 0
  } finally {
    supplyViewer.value.linesLoading = false
  }
}

async function openSupplyViewer(row) {
  if (!row?.id) return
  supplyViewer.value = emptySupplyViewer({ open: true, loading: true })
  try {
    const res = await StockSupplyService.getById(row.id)
    const supply = res?.data?.data || null
    supplyViewer.value.supply = supply
    syncSupplyHeaderForm(supply)
    supplyViewer.value.loading = false
    await fetchSupplyLines(row.id, 0)
  } catch {
    supplyViewer.value.open = false
    $notification($t('stockLoadFailed'), 'error')
    supplyViewer.value.loading = false
  }
}

async function loadMoreSupplyLines() {
  const id = supplyViewer.value.supply?.id
  if (!id || !supplyViewerHasMore.value || supplyViewer.value.linesLoading) return
  await fetchSupplyLines(id, supplyViewer.value.linesPage + 1, { append: true })
}

async function refreshSupplyViewer() {
  const id = supplyViewer.value.supply?.id
  if (!id || !supplyViewer.value.open) return
  try {
    const [supplyRes] = await Promise.all([
      StockSupplyService.getById(id),
      fetchSupplyLines(id, 0)
    ])
    const supply = supplyRes?.data?.data || null
    supplyViewer.value.supply = supply
    syncSupplyHeaderForm(supply)
  } catch {
    /* keep current dialog content */
  }
}

function onSupplyViewerClosed() {
  supplyViewer.value = emptySupplyViewer()
  supplyHeaderForm.value = { supplierName: '', intakeDate: '', intakeTime: '', saving: false }
}

async function saveSupplyHeader() {
  const id = supplyViewer.value.supply?.id
  if (!id || supplyHeaderForm.value.saving) return
  supplyHeaderForm.value.saving = true
  try {
    const res = await StockSupplyService.updateSupply(id, {
      supplierName: supplyHeaderForm.value.supplierName ?? '',
      intakeDate: combineIntakeDateTime(
        supplyHeaderForm.value.intakeDate,
        supplyHeaderForm.value.intakeTime
      )
    })
    const supply = res?.data?.data || null
    if (supply) {
      supplyViewer.value.supply = supply
      syncSupplyHeaderForm(supply)
    }
    $notification($t('stockSupplyUpdated'), 'success')
    await loadHistory(historyPagination.value.currentPage)
  } catch (err) {
    $notification(translateApiError(err, $t, 'stockSupplyUpdateFailed'), 'error')
  } finally {
    supplyHeaderForm.value.saving = false
  }
}

async function deleteSupplyRow(id) {
  try {
    await StockSupplyService.deleteSupply(id)
    $notification($t('stockSupplyDeleted'), 'success')
    if (supplyViewer.value.supply?.id === id) supplyViewer.value.open = false
    await loadHistory(historyPagination.value.currentPage)
  } catch (err) {
    $notification(translateApiError(err, $t, 'stockDeleteFailed'), 'error')
  }
}

async function deleteSupplyLine(id) {
  try {
    await StockItemService.deleteBatch(id)
    $notification($t('stockDeleted'), 'success')
    await Promise.all([refreshSupplyViewer(), loadHistory(historyPagination.value.currentPage)])
  } catch (err) {
    $notification(translateApiError(err, $t, 'stockDeleteFailed'), 'error')
  }
}

function openEditModal(row) {
  const base = Number(row.baseQuantity ?? 0)
  const available = Number(row.availableQuantity ?? 0)
  editModal.value = {
    open: true,
    id: row.id,
    saving: false,
    form: {
      availableQuantity: available,
      baseQuantity: base,
      listBase: base,
      listAvailable: available,
      buyingPrice: Number(row.buyingPrice ?? 0),
      buyingCurrency: row.buyingCurrency ?? CurrencyEnum.DOLLAR,
      buyingRate: Number(row.buyingRate ?? state.exchangeRate ?? 89500),
      usedInReceipt: !!row.usedInReceipt
    }
  }
}

const editModalSoldQty = computed(() =>
  soldQuantity(editModal.value.form?.listBase, editModal.value.form?.listAvailable)
)

const editModalMinBase = computed(() =>
  minBaseQuantity(editModal.value.form?.listBase, editModal.value.form?.listAvailable)
)

function onEditModalBaseQty() {
  const f = editModal.value.form
  const newBase = Number(f.baseQuantity)
  if (Number.isNaN(newBase)) return
  f.availableQuantity = Number(f.listAvailable || 0) + (newBase - Number(f.listBase || 0))
}

async function saveEditModal() {
  if (editModal.value.saving) return
  const f = editModal.value.form
  const newBase = Number(f.baseQuantity)
  const soldQty = editModalSoldQty.value
  const minBase = editModalMinBase.value
  if (!Number.isFinite(newBase) || newBase < minBase || Number(f.availableQuantity) < 0) {
    $notification(stockMinQuantityMessage($t, minBase, soldQty), 'error')
    return
  }
  editModal.value.saving = true
  try {
    const payload = {
      baseQuantity: newBase
    }
    if (!f.usedInReceipt) {
      payload.buyingPrice = Number(f.buyingPrice)
      payload.buyingCurrency = f.buyingCurrency
      payload.buyingRate = Number(f.buyingRate)
    }
    await StockItemService.updateBatch(editModal.value.id, payload)
    editModal.value.open = false
    $notification($t('stockUpdated'), 'success')
    await Promise.all([refreshSupplyViewer(), loadHistory(historyPagination.value.currentPage)])
  } catch (err) {
    $notification(translateApiError(err, $t, 'stockUpdateFailed'), 'error')
  } finally {
    editModal.value.saving = false
  }
}

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString(state.lang === 'ar' ? 'ar-LB' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function formatMoney(amount, currency) {
  const n = Number(amount ?? 0)
  return isDollarCurrency(currency) ? `$${n.toFixed(2)}` : `${Math.round(n).toLocaleString('en-US')} LBP`
}
</script>

<style scoped>
.stock-page {
  position: relative;
  min-height: 100vh;
  background: #eff5f6;
  color: #16363a;
}

.stock-atmosphere {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 12% 14%, rgba(32, 180, 198, 0.14), transparent 36%),
    radial-gradient(circle at 88% 82%, rgba(25, 119, 131, 0.12), transparent 40%);
}

.stock-shell {
  position: relative;
  width: 100%;
  padding: 16px 24px 36px;
}

.stock-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  background: linear-gradient(135deg, #f4fbfc 0%, #eef7f8 52%, #f8fcfd 100%);
  color: #16363a;
  border: 1px solid rgba(25, 119, 131, 0.12);
  border-radius: 20px;
  padding: 16px 22px;
  margin-bottom: 16px;
  box-shadow: 0 8px 22px rgba(22, 54, 58, 0.05);
}

.stock-hero__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stock-hero__orb {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: rgba(25, 119, 131, 0.1);
  color: #197783;
  display: grid;
  place-items: center;
}

.stock-hero__brand h1 {
  margin: 0;
  font-size: 1.28rem;
  font-weight: 800;
  color: #16363a;
}

.stock-hero__brand p {
  margin: 2px 0 0;
  color: #5f7a7e;
  font-size: 0.84rem;
}

.stock-hero__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.stock-kpis {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(25, 119, 131, 0.12);
}

.stock-kpi {
  display: flex;
  flex-direction: column;
}

.stock-kpi__label {
  font-size: 0.7rem;
  color: #5f7a7e;
}

.stock-kpi__val {
  font-size: 0.96rem;
  font-weight: 800;
  color: #16363a;
}

.stock-kpi__val--warn {
  color: #b45309;
}

.stock-kpi__sep {
  width: 1px;
  height: 22px;
  background: rgba(25, 119, 131, 0.14);
}

.stock-tabs {
  display: flex;
  gap: 6px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(25, 119, 131, 0.12);
  padding: 4px;
  border-radius: 12px;
}

.stock-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: #5f7a7e;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
}

.stock-tab.active {
  background: #ffffff;
  color: #197783;
  box-shadow: 0 2px 10px rgba(22, 54, 58, 0.08);
}

.stock-tab__badge {
  padding: 1px 6px;
  border-radius: 999px;
  background: #197783;
  color: #fff;
  font-size: 0.7rem;
}

.stock-receive {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.scan-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: stretch;
  margin-bottom: 0.85rem;
}

.scan-bar__field {
  flex: 1 1 260px;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 0.75rem;
  border: 1px solid transparent;
  border-radius: 12px;
  background: linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #2293a1, #32d8ee) border-box;
}

.scan-bar__lead {
  flex-shrink: 0;
}

.scan-bar__ac {
  flex: 1;
  min-width: 0;
}

.scan-bar__ac :deep(.pos-ac__field) {
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  min-height: 36px;
  padding: 0;
}

.scan-bar__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 1rem;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid rgba(34, 147, 161, 0.28);
  background: #fff;
  color: #16363a;
  font-weight: 700;
  cursor: pointer;
}

.scan-bar__btn--accent {
  border: none;
  background: linear-gradient(135deg, #2293a1, #197783);
  color: #fff;
}

.scan-bar__btn--accent:hover {
  filter: brightness(1.05);
}

.manifest-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.7rem;
}

.manifest-head h2 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1rem;
}

.count-pill {
  min-width: 1.3rem;
  height: 1.3rem;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  background: #e7f4f6;
  color: #197783;
  font-size: 0.72rem;
  font-weight: 750;
}

.text-link {
  border: 0;
  background: transparent;
  color: #197783;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  cursor: pointer;
}

.ac-option {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
}

.ac-thumb {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: #e8f4f6;
  color: #197783;
  font-weight: 750;
  flex-shrink: 0;
}

.ac-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ac-text {
  display: grid;
  gap: 0.1rem;
  min-width: 0;
}

.ac-text small {
  color: #5f7a7e;
}

.stock-card {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  border: 1px solid rgba(25, 119, 131, 0.14);
  padding: 15px 18px;
  box-shadow: 0 8px 24px rgba(22, 54, 58, 0.05);
}

.stock-card--compact {
  padding: 13px 16px;
}

.stock-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.stock-card__title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 700;
  font-size: 0.92rem;
  color: #16363a;
}

/* Blue/Teal Gradient-Bordered Inputs (matching AddItems dialog) */
.stock-input,
.stock-search-box {
  border: 1px solid transparent;
  border-radius: 10px;
  background: linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #2293a1, #32d8ee) border-box;
  outline: none;
  transition: box-shadow 0.2s ease;
}

.stock-input {
  height: 36px;
  padding: 0 11px;
  color: #16363a;
  font-size: 0.86rem;
  width: 100%;
  appearance: textfield;
  -moz-appearance: textfield;
}

.stock-input::-webkit-outer-spin-button,
.stock-input::-webkit-inner-spin-button,
.buy-price-input::-webkit-outer-spin-button,
.buy-price-input::-webkit-inner-spin-button,
input[type='number']::-webkit-outer-spin-button,
input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

input[type='number'] {
  appearance: textfield;
  -moz-appearance: textfield;
}

.stock-input:hover,
.stock-input:focus,
.stock-search-box:focus-within {
  box-shadow: 0 0 0 3px rgba(34, 147, 161, 0.22);
}

/* Responsive top batch defaults */
.stock-defaults-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(150px, 1fr);
  gap: 12px;
  align-items: end;
}

@media (max-width: 600px) {
  .stock-defaults-grid {
    grid-template-columns: 1fr;
  }
}

.stock-filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}

.stock-filters-grid--history {
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
}

.stock-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stock-field--rate {
  text-align: center;
}

.stock-field--rate label {
  text-align: center;
}

.stock-input--centered {
  text-align: center;
}

.stock-field label {
  font-size: 0.73rem;
  font-weight: 700;
  color: #5f7a7e;
}

.stock-qty-min {
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.3;
  color: #9a5b12;
}

.stock-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 16px;
  color: #5f7a7e;
  text-align: center;
}

.stock-empty__orb {
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: rgba(25, 119, 131, 0.1);
  color: #197783;
  display: grid;
  place-items: center;
}

.stock-lines-wrap {
  --stock-line-cols: minmax(0, 1fr) 7.4rem 7.2rem 3rem 2.8rem;
  --stock-line-gap: 0.65rem;
  --stock-line-pad-x: 14px;
  max-height: 50vh;
  overflow-y: auto;
}

.stock-lines-table {
  display: grid;
  grid-template-columns: var(--stock-line-cols);
  column-gap: var(--stock-line-gap);
  row-gap: 8px;
  align-items: center;
}

.stock-lines-head,
.stock-line {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
  align-items: center;
  box-sizing: border-box;
  padding-inline: var(--stock-line-pad-x);
  border: 1px solid transparent;
}

.stock-lines-head {
  position: sticky;
  top: 0;
  z-index: 1;
  padding-block: 0 6px;
  background: #ffffff;
}

.stock-line {
  padding-block: 10px;
  border-radius: 12px;
  border-color: rgba(34, 147, 161, 0.2);
  background: linear-gradient(135deg, #fbfefe 0%, #f3fafb 100%);
}

.stock-col-label {
  display: block;
  width: 100%;
  text-align: center;
  color: #5f7a7e;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  line-height: 1.2;
  white-space: nowrap;
}

.stock-col-label--start {
  text-align: start;
}

.stock-col-label--spacer {
  visibility: hidden;
}

.stock-line__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.stock-line__photo {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 11px;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: #e8f4f6;
  color: #197783;
  font-weight: 800;
  border: none;
  padding: 0;
}

.stock-line__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.stock-line__photo--sm {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  font-size: 0.78rem;
}

.stock-line__photo--clickable {
  position: relative;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.stock-line__photo--clickable:hover {
  transform: scale(1.06);
  box-shadow: 0 6px 14px rgba(25, 119, 131, 0.2);
}

.stock-line__photo--clickable:hover .stock-line__photo-hint {
  opacity: 1;
}

.stock-line__photo-hint {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(15, 23, 42, 0.42);
  color: #fff;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.stock-line__meta strong {
  display: block;
  font-size: 0.88rem;
  line-height: 1.25;
}

.cell-item--with-photo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cell-item--with-photo strong {
  display: block;
  min-width: 0;
}

/* Match OrderItemsList quantity style */
.quantity-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 2.05rem;
  box-sizing: border-box;
  background: #f2f7f8;
  border: 1px solid rgba(25, 119, 131, 0.16);
  border-radius: 999px;
  padding: 0.12rem;
  gap: 0.15rem;
}

.quantity-btn {
  width: 1.7rem;
  height: 1.7rem;
  border: 1px solid transparent;
  border-radius: 999px;
  background: #ffffff;
  color: #16363a;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s, transform 0.15s;
}

.quantity-btn:hover {
  border-color: rgba(32, 180, 198, 0.45);
  background: #eefafc;
  transform: scale(1.04);
}

.quantity-value {
  flex: 1;
  min-width: 1.8rem;
  width: 2rem;
  height: 1.7rem;
  box-sizing: border-box;
  text-align: center;
  direction: ltr;
  font-weight: 700;
  font-size: 0.85rem;
  color: #16363a;
  border: none;
  background: transparent;
  outline: none;
  padding: 0;
  appearance: textfield;
  -moz-appearance: textfield;
}

.quantity-value::-webkit-outer-spin-button,
.quantity-value::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.stock-required-mark {
  margin-inline-start: 0.2rem;
  font-style: normal;
  font-weight: 800;
  color: #ef5b5b;
}

.stock-input.is-invalid,
.quantity-controls.is-invalid {
  background: #fff6f6;
  border-color: #ef4444;
  box-shadow: inset 0 0 0 1px #ef4444;
}

.buy-price-input {
  width: 100%;
  height: 2.05rem !important;
  box-sizing: border-box;
  text-align: center;
  justify-self: stretch;
}

.currency-chip {
  width: 100%;
  min-width: 0;
  height: 2.05rem;
  padding: 0 0.45rem;
  border-radius: 10px;
  border: 1px solid rgba(34, 147, 161, 0.25);
  background: linear-gradient(180deg, #ffffff, #f0fbfc);
  color: #197783;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  justify-self: stretch;
}

.currency-chip:hover {
  background: #e8f4f5;
  border-color: #2293a1;
}

/* Keep modal price-group if present */
.price-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.price-group__input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #2293a1, #32d8ee) border-box;
  font-weight: 700;
  font-size: 0.86rem;
  color: #16363a;
  appearance: textfield;
  -moz-appearance: textfield;
}

.price-group__input::-webkit-outer-spin-button,
.price-group__input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.price-group__curr {
  min-width: 3rem;
  height: 36px;
  padding: 0 0.65rem;
  border-radius: 10px;
  border: 1px solid rgba(34, 147, 161, 0.25);
  background: linear-gradient(180deg, #ffffff, #f0fbfc);
  color: #197783;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.price-group__curr:disabled,
.stock-input:disabled,
.price-group__input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.price-group.is-locked {
  opacity: 0.72;
}

.supply-header-card {
  margin-bottom: 14px;
  padding: 14px 14px 12px;
  border-radius: 14px;
  border: 1px solid rgba(25, 119, 131, 0.14);
  background: linear-gradient(180deg, #f7fcfd 0%, #ffffff 100%);
}

.supply-header-card__top {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 12px;
}

.supply-header-card__top strong {
  font-size: 0.92rem;
  color: #16363a;
}

.supply-header-card__top span {
  font-size: 0.78rem;
  color: #5f7a7e;
}

.supply-header-card__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 0.9fr);
  gap: 12px;
}

.supply-header-card__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.stock-supplier-input {
  display: flex;
  align-items: center;
  gap: 0;
  min-height: 36px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #2293a1, #32d8ee) border-box;
  overflow: hidden;
}

.stock-supplier-input__glyph {
  display: grid;
  place-items: center;
  width: 36px;
  flex-shrink: 0;
  color: #197783;
  background: rgba(25, 119, 131, 0.06);
}

.stock-supplier-input__field {
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  border-radius: 0 !important;
  height: 34px;
}

@media (max-width: 720px) {
  .supply-header-card__grid {
    grid-template-columns: 1fr;
  }
}

.stock-remove-btn {
  width: 2.05rem;
  height: 2.05rem;
  justify-self: center;
  border-radius: 10px;
  border: 1px solid rgba(220, 38, 38, 0.25);
  background: #fff5f5;
  color: #dc2626;
  cursor: pointer;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .stock-lines-table {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .stock-lines-head {
    display: none;
  }

  .stock-line {
    display: grid;
    grid-column: auto;
    grid-template-columns: minmax(0, 1fr) 3rem 2.05rem;
    grid-template-areas:
      'item item action'
      'qty currency action'
      'price currency action';
    row-gap: 0.75rem;
    column-gap: 0.65rem;
  }

  .stock-line__left {
    grid-area: item;
  }

  .quantity-controls {
    grid-area: qty;
    max-width: 7.4rem;
  }

  .buy-price-input {
    grid-area: price;
    max-width: 7.2rem;
  }

  .currency-chip {
    grid-area: currency;
    align-self: center;
  }

  .stock-remove-btn {
    grid-area: action;
  }
}

.stock-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(25, 119, 131, 0.14);
}

.stock-summary-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 10px;
  background: rgba(25, 119, 131, 0.08);
  color: #16363a;
  font-size: 0.86rem;
}

.stock-footer__actions {
  display: flex;
  gap: 8px;
}

.stock-btn {
  height: 36px;
  padding: 0 16px;
  border-radius: 10px;
  border: none;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.stock-btn--soft {
  background: rgba(25, 119, 131, 0.1);
  color: #16363a;
}

.stock-btn--primary {
  background: linear-gradient(135deg, #197783 0%, #16363a 100%);
  color: #ffffff;
}

.stock-history-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stock-filters-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(25, 119, 131, 0.1);
}

.stock-filters-bar--end {
  justify-content: flex-end;
}

.supply-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.supply-card {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.2fr) auto;
  gap: 12px 16px;
  align-items: center;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(25, 119, 131, 0.12);
  background: linear-gradient(180deg, #ffffff 0%, #f7fbfc 100%);
}

.supply-card--depleted {
  background: linear-gradient(180deg, #fffaf5 0%, #fff5f0 100%);
  border-color: rgba(180, 83, 9, 0.22);
}

.supply-card__lead {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.supply-card__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.supply-card__meta strong {
  font-size: 0.95rem;
  color: #16363a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.supply-card__meta span {
  font-size: 0.78rem;
  color: #5f7a7e;
}

.supply-card__stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}

.supply-stat {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.supply-stat small {
  font-size: 0.68rem;
  font-weight: 700;
  color: #5f7a7e;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.supply-stat strong {
  font-size: 0.9rem;
  color: #16363a;
}

.used-badge {
  display: inline-block;
  margin-top: 2px;
  color: #b45309;
  font-weight: 650;
}

.stock-empty--compact {
  min-height: 140px;
  padding: 24px 12px;
}

.stock-modal--wide .stock-modal__sub {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: #5f7a7e;
  font-weight: 500;
}

.stock-table-wrap {
  overflow-x: auto;
}

.supply-lines-more {
  display: flex;
  justify-content: center;
  padding: 14px 0 4px;
}

.stock-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.stock-table th {
  text-align: start;
  padding: 11px 10px;
  border-bottom: 2px solid rgba(25, 119, 131, 0.14);
  color: #5f7a7e;
  font-size: 0.78rem;
  font-weight: 700;
}

.stock-table td {
  padding: 11px 10px;
  border-bottom: 1px solid rgba(25, 119, 131, 0.08);
}

.row-negative {
  background: #fff5f5;
}

.cell-item strong {
  display: block;
}

.cell-item small {
  color: #5f7a7e;
  font-size: 0.74rem;
}

.qty-pill {
  display: inline-flex;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
  font-weight: 700;
  font-size: 0.8rem;
}

.qty-pill--danger {
  background: #fee2e2;
  color: #b91c1c;
}

.qty-pill--warn {
  background: #fef3c7;
  color: #b45309;
}

.row-actions {
  display: flex;
  gap: 6px;
}

.row-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(25, 119, 131, 0.2);
  background: #fff;
  color: #197783;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.row-btn--danger {
  color: #dc2626;
  border-color: rgba(220, 38, 38, 0.25);
}

.row-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 760px) {
  .supply-card {
    grid-template-columns: 1fr;
  }

  .row-actions {
    justify-content: flex-end;
  }
}

.stock-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 14px;
}

.stock-modal {
  background: #ffffff;
  border-radius: 18px;
  overflow: hidden;
  color: #16363a;
  max-height: min(90vh, 720px);
  display: flex;
  flex-direction: column;
}

.stock-modal--wide {
  max-height: min(90vh, 820px);
}

/* Scroll on the shell (ltr) so the scrollbar stays on the right in RTL */
.stock-modal--scroll {
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

.stock-modal__head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: linear-gradient(135deg, #16363a 0%, #197783 100%);
  color: #fff;
  flex-shrink: 0;
}

.stock-modal__head h3 {
  margin: 0;
  font-size: 1.02rem;
}

.stock-modal__close {
  border: none;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
}

.stock-modal__body {
  padding: 16px 18px;
  flex: 1 1 auto;
  min-height: 0;
}

.stock-modal__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.stock-modal__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 18px;
  border-top: 1px solid rgba(25, 119, 131, 0.12);
  flex-shrink: 0;
}

@media (max-width: 1440px) {
  .scan-bar__field,
  .scan-bar__btn {
    min-height: 40px;
  }
  .stock-card__title {
    font-size: 0.86rem;
  }
}

@media (max-width: 720px) {
  .stock-shell {
    padding: 12px 12px 28px;
  }
  .stock-modal__grid {
    grid-template-columns: 1fr;
  }
  .scan-bar__btn span {
    display: none;
  }
}

.stock-image-preview {
  position: relative;
  display: inline-block;
  max-width: 100%;
  background: #fff;
  border-radius: 16px;
  padding: 1.1rem;
  text-align: center;
  box-shadow: 0 20px 56px rgba(15, 23, 42, 0.2);
}

.stock-image-preview__frame {
  display: inline-block;
  max-width: 100%;
  line-height: 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #eef2f7;
}

.stock-image-preview__close {
  position: absolute;
  top: 0.6rem;
  inset-inline-end: 0.6rem;
  z-index: 5;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.55);
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.stock-image-preview__close:hover {
  background: rgba(15, 23, 42, 0.78);
}

.stock-image-preview__img {
  max-width: 100%;
  max-height: min(70vh, 580px);
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}

.stock-image-preview__name {
  margin: 0.85rem 0 0;
  font-size: 0.94rem;
  font-weight: 800;
  color: #1e293b;
}
</style>

<style>
.stock-image-preview-overlay {
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
  background: rgba(15, 23, 42, 0.5) !important;
}

.stock-image-preview-overlay .v-overlay__content {
  background: transparent !important;
  box-shadow: none !important;
}
</style>
