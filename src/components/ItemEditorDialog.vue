<template>
  <v-dialog
    :model-value="modelValue"
    content-class="ied-overlay item-editor-dialog-responsive"
    :dir="lang.dir"
    @update:model-value="onDialogModelUpdate"
  >
    <v-form ref="itemFormRef" class="ied-form" @submit.prevent="saveItem">
      <div class="ied" :dir="lang.dir">
        <!-- Soft media rail: image lives here, never among the fields -->
        <aside class="ied-rail">
          <div class="ied-rail__eyebrow">
            <span class="ied-pulse" />
            {{ $t('livePreview') }}
          </div>

          <input
            ref="itemImageInputRef"
            type="file"
            accept="image/*"
            class="ied-hidden-input"
            @change="onItemImageFileChange"
          />
          <div
            class="ied-shot"
            :class="{ 'has-image': !!itemImagePreview }"
            @click="triggerItemImagePick"
          >
            <template v-if="itemImagePreview">
              <v-img
                :src="itemImagePreview"
                cover
                class="ied-shot__img"
                @click.stop="openImagePreview"
              />
              <div class="ied-shot__actions">
                <button type="button" class="ied-shot-btn" :title="$t('zoom')" @click.stop="openImagePreview">
                  <v-icon size="16">mdi-magnify-plus-outline</v-icon>
                </button>
                <button type="button" class="ied-shot-btn" :title="$t('image')" @click.stop="triggerItemImagePick">
                  <v-icon size="16">mdi-camera-outline</v-icon>
                </button>
                <button type="button" class="ied-shot-btn ied-shot-btn--danger" :title="$t('remove')" @click.stop="removeItemImage">
                  <v-icon size="16">mdi-trash-can-outline</v-icon>
                </button>
              </div>
            </template>
            <template v-else>
              <span class="ied-shot__icon">
                <v-icon size="28">mdi-image-plus-outline</v-icon>
              </span>
              <span class="ied-shot__text">{{ $t('image') }}</span>
            </template>
          </div>

          <div class="ied-preview">
            <div v-if="previewNames.primary" class="ied-preview__name">{{ previewNames.primary }}</div>
            <div v-else class="ied-skeleton ied-skeleton--lg" />
            <div v-if="previewNames.secondary" class="ied-preview__alt">{{ previewNames.secondary }}</div>

            <span v-if="selectedCategoryName" class="ied-tag">
              <v-icon size="13">mdi-shape-outline</v-icon>
              <span>{{ selectedCategoryName }}</span>
            </span>
            <div v-else class="ied-skeleton ied-skeleton--sm" />

            <div class="ied-preview__price">
              <span class="ied-num">{{ previewPriceLabel }}</span>
            </div>
            <div v-if="itemForm.barcode" class="ied-preview__barcode">
              <v-icon size="14">mdi-barcode</v-icon>
              <span class="ied-num">{{ itemForm.barcode }}</span>
            </div>
          </div>

          <div class="ied-rail__stock">
            <div class="ied-rail__stock-head">
              <span>{{ $t('totalAvailable') }}</span>
              <strong class="ied-num">
                {{ stockTotals.available }}<small v-if="isEditing"> / {{ stockTotals.base }}</small>
              </strong>
            </div>
            <div class="ied-meter ied-meter--rail">
              <span :style="{ width: `${stockTotals.level}%` }" />
            </div>
          </div>
        </aside>

        <div class="ied-main">
          <header class="ied-head">
            <span class="ied-head__orb">
              <v-icon size="20">{{ isEditing ? 'mdi-pencil-outline' : 'mdi-plus' }}</v-icon>
            </span>
            <div class="ied-head__titles">
              <h2>{{ isEditing ? $t('editItem') : $t('addItem') }}</h2>
            </div>
            <button type="button" class="ied-close" :aria-label="$t('close')" @click.stop="closeDialog">
              <v-icon size="18">mdi-close</v-icon>
            </button>
          </header>

          <div class="ied-body">
            <!-- Names side by side, category beside them (no image here) -->
            <section class="ied-identity">
              <div class="ied-names">
                <div class="ied-f">
                  <div class="ied-label">{{ $t('nameAr') }}<i>*</i></div>
                  <v-text-field
                    v-model="itemForm.nameAr"
                    persistent-placeholder
                    :placeholder="$t('placeholderNameAr')"
                    variant="outlined"
                    density="compact"
                    hide-details="auto"
                    :rules="[requiredRule]"
                    class="ied-field"
                  />
                </div>
                <div class="ied-f">
                  <div class="ied-label">{{ $t('nameEn') }}</div>
                  <v-text-field
                    v-model="itemForm.nameEn"
                    persistent-placeholder
                    :placeholder="$t('placeholderNameEn')"
                    variant="outlined"
                    density="compact"
                    hide-details="auto"
                    class="ied-field"
                  />
                </div>
              </div>

              <div class="ied-f ied-category">
                <div class="ied-label">{{ $t('category') }}<i>*</i></div>
                <PosAutocomplete
                  v-model="itemForm.categoryId"
                  :placeholder="$t('searchCategory')"
                  :items="categorySelectOptions"
                  item-title="name"
                  item-value="id"
                  :required="true"
                  :hide-details="false"
                  :error-message="categorySelectError"
                  :no-data-text="$t('noAutocompleteResults')"
                  clearable
                  class="ied-ac"
                  @update:search="onCategorySelectSearch"
                />
              </div>
            </section>

          <!-- Barcode on its own line -->
          <section class="ied-f">
            <div class="ied-label">{{ $t('barcode') }}<i>*</i></div>
            <div class="ied-barcode" :class="{ 'is-locked': barcodeFieldDisabled }">
              <span class="ied-barcode__glyph">
                <v-icon size="18">{{ barcodeFieldDisabled ? 'mdi-lock-outline' : 'mdi-barcode' }}</v-icon>
              </span>
              <v-text-field
                v-model="itemForm.barcode"
                dir="ltr"
                persistent-placeholder
                :placeholder="$t('placeholderBarcode')"
                variant="outlined"
                density="compact"
                hide-details="auto"
                :rules="[requiredRule]"
                :disabled="barcodeFieldDisabled"
                class="ied-field ied-field--bare ied-barcode__input"
              />
              <div class="ied-barcode__actions">
                <button type="button" class="ied-soft-btn" :title="$t('scanBarcode')" @click="openBarcodeListenDialog">
                  <v-icon size="16">mdi-barcode-scan</v-icon>
                  <span>{{ $t('scanBarcode') }}</span>
                </button>
                <button type="button" class="ied-soft-btn ied-soft-btn--teal" :title="$t('generateBarcode')" @click="handleGenerateBarcode">
                  <v-icon size="16">mdi-auto-fix</v-icon>
                  <span>{{ $t('generateBarcode') }}</span>
                </button>
              </div>
            </div>
          </section>

          <!-- Selling price above stock; quiet profit beside it -->
          <section class="ied-price" :class="{ 'has-error': sellingPriceError }">
            <div class="ied-price__main">
              <div class="ied-label">{{ $t('sellingPrice') }}<i>*</i></div>
              <div class="ied-price__well">
                <input
                  :value="getSellingPriceDisplayValue()"
                  type="number"
                  inputmode="decimal"
                  :step="isSellingDollar ? 0.01 : 1"
                  :placeholder="isSellingDollar ? '0.00' : '0'"
                  :aria-label="$t('sellingPrice')"
                  class="ied-price__input"
                  min="0"
                  @input="onSellingPriceInput($event.target.value)"
                  @blur="validateSellingPrice"
                />
                <div class="ied-seg" role="group">
                  <button type="button" :class="{ 'is-active': isSellingDollar }" @click="setSellingCurrency(true)">$</button>
                  <button type="button" :class="{ 'is-active': !isSellingDollar }" @click="setSellingCurrency(false)">LBP</button>
                </div>
              </div>
              <div class="ied-price__hint">
                <span v-if="sellingPriceError" class="ied-price__error">{{ $t('priceMustBeGreaterThanZero') }}</span>
                <span v-else-if="sellingCounterpartLabel" class="ied-num">≈ {{ sellingCounterpartLabel }}</span>
              </div>
            </div>

            <div
              class="ied-profit"
              :class="`ied-profit--${profitTone(headlineProfitPercent)}`"
            >
              <span class="ied-profit__label">{{ $t('profitPercentage') }}</span>
              <strong class="ied-num">{{ formatProfit(headlineProfitPercent) }}</strong>
            </div>
          </section>

          <!-- Stock: batch ledger — qty hero, cost + expiry as meta -->
          <section class="ied-stock">
            <div class="ied-stock__head">
              <div class="ied-stock__title">
                <span class="ied-stock__glyph">
                  <v-icon size="16">mdi-layers-triple-outline</v-icon>
                </span>
                <h3>{{ isEditing ? $t('itemStockTitle') : $t('stockWizardStepStock') }}</h3>
                <span v-if="inlineBatches.length" class="ied-count">{{ inlineBatches.length }}</span>
              </div>
              <button
                v-if="!showInlineStockForm"
                type="button"
                class="ied-add"
                @click.stop="toggleInlineStockForm"
              >
                <v-icon size="16">mdi-plus</v-icon>
                <span>{{ $t('addStockBatch') }}</span>
              </button>
            </div>

            <Transition name="ied-expand">
                <div v-if="showInlineStockForm" class="ied-tray-wrap">
                  <div class="ied-tray ied-tray--add">
                    <div class="ied-tray__bar">
                      <strong>{{ $t('addStockBatch') }}</strong>
                      <button
                        type="button"
                        class="ied-tray__close"
                        :aria-label="$t('cancel')"
                        @click.stop="closeInlineStockForm"
                      >
                        <v-icon size="18">mdi-close</v-icon>
                      </button>
                    </div>
                    <div class="ied-tray__nums ied-tray__nums--add">
                      <div class="ied-f">
                        <div class="ied-label">{{ $t('quantity') }}<i>*</i></div>
                        <v-text-field
                          v-model.number="inlineStockForm.quantity"
                          type="number"
                          min="1"
                          :error="inlineStockQtyInvalid"
                          variant="outlined"
                          density="compact"
                          hide-details
                          class="ied-field ied-field--white ied-field--sm"
                        />
                      </div>
                      <div class="ied-f">
                        <div class="ied-label">{{ $t('buyingPrice') }}<i>*</i></div>
                        <v-text-field
                          v-model.number="inlineStockForm.buyingPrice"
                          type="number"
                          min="0"
                          :error="inlineStockPriceInvalid"
                          variant="outlined"
                          density="compact"
                          hide-details
                          class="ied-field ied-field--white ied-field--sm ied-field--seg"
                        >
                          <template #append-inner>
                            <div class="ied-seg ied-seg--sm" role="group" @mousedown.stop>
                              <button
                                type="button"
                                :class="{ 'is-active': isDollarCurrency(inlineStockForm.buyingCurrency) }"
                                @click.stop="setBuyingCurrency(inlineStockForm, CurrencyEnum.DOLLAR)"
                              >$</button>
                              <button
                                type="button"
                                :class="{ 'is-active': !isDollarCurrency(inlineStockForm.buyingCurrency) }"
                                @click.stop="setBuyingCurrency(inlineStockForm, CurrencyEnum.LBP)"
                              >LBP</button>
                            </div>
                          </template>
                        </v-text-field>
                      </div>
                      <div class="ied-f">
                        <div class="ied-label">{{ $t('buyingRate') }}</div>
                        <v-text-field
                          v-model.number="inlineStockForm.buyingRate"
                          type="number"
                          min="1"
                          variant="outlined"
                          density="compact"
                          hide-details
                          class="ied-field ied-field--white ied-field--sm"
                        />
                      </div>
                      <div class="ied-tray__actions">
                        <span
                          class="ied-pill ied-tip"
                          :class="`ied-pill--${profitTone(inlineStockProfitPercent)}`"
                        >
                          <span class="ied-num">{{ formatProfit(inlineStockProfitPercent) }}</span>
                          <span class="ied-tip__bubble">{{ $t('profitPercentage') }}</span>
                        </span>
                        <button
                          type="button"
                          class="ied-mini"
                          @click.stop="commitAddBatch"
                        >
                          <v-icon size="16">mdi-plus</v-icon>
                          {{ $t('add') }}
                        </button>
                      </div>
                    </div>
                    <div class="ied-tray__meta">
                      <div class="ied-f">
                        <div class="ied-label">
                          {{ $t('supplierName') }}
                          <span class="ied-opt-tag">{{ $t('optional') }}</span>
                        </div>
                        <div class="ied-supplier" role="group" :aria-label="$t('supplierName')">
                          <span class="ied-supplier__glyph">
                            <v-icon size="18">mdi-truck-outline</v-icon>
                          </span>
                          <v-text-field
                            v-model="inlineStockForm.supplierName"
                            :dir="lang.dir"
                            persistent-placeholder
                            :placeholder="$t('placeholderSupplier')"
                            variant="outlined"
                            density="compact"
                            hide-details
                            class="ied-field ied-field--bare ied-supplier__input"
                          />
                        </div>
                      </div>
                      <div class="ied-f ied-expiry-block">
                        <div class="ied-label">
                          {{ $t('expiryDate') }}
                          <span class="ied-opt-tag">{{ $t('optional') }}</span>
                        </div>
                        <div class="ied-expiry-ctrl">
                          <PosDateInput
                            v-model="inlineStockForm.expiryDate"
                            :placeholder="$t('selectDatePlaceholder')"
                          />
                          <button
                            v-if="inlineStockForm.expiryDate"
                            type="button"
                            class="ied-expiry-ctrl__clear"
                            :aria-label="$t('clear')"
                            @click.stop="inlineStockForm.expiryDate = ''"
                          >
                            <v-icon size="16">mdi-close</v-icon>
                          </button>
                        </div>
                        <p
                          v-if="inlineStockForm.expiryDate"
                          class="ied-expiry-status"
                          :class="`ied-expiry-status--${expiryTone(inlineStockForm.expiryDate)}`"
                        >
                          {{ formatExpiryStatus(inlineStockForm.expiryDate) }}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>

              <div v-if="inlineStockLoading" class="ied-skel-list" :aria-label="$t('loading')">
                <span v-for="n in 2" :key="n" class="ied-skel-row" />
              </div>

              <div v-else-if="!inlineBatches.length" class="ied-empty">
                <span class="ied-empty__icon">
                  <v-icon size="20">mdi-package-variant</v-icon>
                </span>
                <strong>{{ $t('noStockBatches') }}</strong>
              </div>

              <div v-else class="ied-batches">
                <article
                  v-for="(batch, index) in inlineBatches"
                  :key="batch.id"
                  class="ied-batch"
                  :class="{ 'is-editing': editingBatchId === batch.id }"
                >
                  <!-- Summary ↔ edit swap: one surface, no duplicated values or Cancel -->
                  <Transition name="ied-swap" mode="out-in">
                    <div
                      v-if="editingBatchId !== batch.id"
                      :key="`row-${batch.id}`"
                      class="ied-si"
                      :class="{ 'ied-si--expired': expiryTone(batch.expiryDate) === 'expired' }"
                    >
                      <div class="ied-si__main">
                        <span class="ied-si__id" aria-hidden="true">
                          <bdi class="ied-num">#{{ inlineBatches.length - index }}</bdi>
                        </span>

                        <div class="ied-si__inventory">
                          <div class="ied-si__inventory-top">
                            <div class="ied-si__qty-line">
                              <span class="ied-si__qty-label">{{ $t('availableQty') }}</span>
                              <bdi class="ied-si__qty-value ied-num">
                                <strong>{{ Number(batch.availableQuantity ?? 0) }}</strong>
                                <span class="ied-si__qty-slash">/</span>
                                <span class="ied-si__qty-base">{{ Number(batch.baseQuantity ?? 0) }}</span>
                              </bdi>
                              <span v-if="batch.usedInReceipt" class="ied-used">
                                {{ $t('usedInReceiptBadge') }}
                              </span>
                            </div>
                            <span
                              v-if="batch.supplierName"
                              class="ied-si__supplier-badge"
                              :aria-label="`${$t('supplierLabel')}: ${batch.supplierName}`"
                            >
                              <v-icon size="14" aria-hidden="true">mdi-truck-outline</v-icon>
                              <span class="ied-si__supplier-name" dir="auto">{{ batch.supplierName }}</span>
                            </span>
                          </div>
                          <div
                            class="ied-si__meter"
                            role="progressbar"
                            :aria-valuenow="Math.round(batchLevel(batch))"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            :aria-label="`${$t('availableQty')} ${Number(batch.availableQuantity ?? 0)} / ${Number(batch.baseQuantity ?? 0)}`"
                          >
                            <span
                              class="ied-si__meter-fill"
                              :style="{ width: `${batchLevel(batch)}%` }"
                            />
                          </div>
                        </div>

                        <div class="ied-si__price">
                          <span class="ied-si__cap">{{ $t('buyingPrice') }}</span>
                          <bdi class="ied-si__price-value ied-num">{{
                            formatInlineMoney(batch.buyingPrice, batch.buyingCurrency)
                          }}</bdi>
                        </div>

                        <div class="ied-si__profit">
                          <span class="ied-si__cap">{{ $t('stockProfitLabel') }}</span>
                          <span
                            class="ied-si__profit-badge"
                            :class="`ied-si__profit-badge--${profitTone(batchProfitPercent(batch))}`"
                          >
                            <svg
                              v-if="profitTone(batchProfitPercent(batch)) === 'up'"
                              class="ied-si__trend"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              aria-hidden="true"
                            >
                              <path stroke-linecap="round" stroke-linejoin="round" d="M3 17l6-6 4 4 8-8" />
                              <path stroke-linecap="round" stroke-linejoin="round" d="M14 7h7v7" />
                            </svg>
                            <svg
                              v-else-if="profitTone(batchProfitPercent(batch)) === 'down'"
                              class="ied-si__trend"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              aria-hidden="true"
                            >
                              <path stroke-linecap="round" stroke-linejoin="round" d="M3 7l6 6 4-4 8 8" />
                              <path stroke-linecap="round" stroke-linejoin="round" d="M21 10v7h-7" />
                            </svg>
                            <svg
                              v-else
                              class="ied-si__trend"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              aria-hidden="true"
                            >
                              <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
                            </svg>
                            <bdi class="ied-num">{{ formatProfit(batchProfitPercent(batch)) }}</bdi>
                          </span>
                        </div>

                        <div class="ied-si__actions">
                          <button
                            type="button"
                            class="ied-si__btn ied-si__btn--edit"
                            :aria-label="`${$t('editStockQty')} #${inlineBatches.length - index}`"
                            @click.stop="startEditBatch(batch)"
                          >
                            <svg
                              class="ied-si__btn-icon"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              stroke-width="1.8"
                              aria-hidden="true"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                            <span class="ied-si__tip" role="tooltip">{{ $t('editStockQty') }}</span>
                          </button>
                          <button
                            v-if="!batch.usedInReceipt"
                            type="button"
                            class="ied-si__btn ied-si__btn--delete"
                            :aria-label="`${$t('deleteStockQty')} #${inlineBatches.length - index}`"
                            @click.stop="deleteBatchLocal(batch)"
                          >
                            <svg
                              class="ied-si__btn-icon"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              stroke-width="1.8"
                              aria-hidden="true"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                            <span class="ied-si__tip" role="tooltip">{{ $t('deleteStockQty') }}</span>
                          </button>
                        </div>
                      </div>

                      <div
                        v-if="hasBatchTimeline(batch)"
                        class="ied-si__meta"
                      >
                        <div
                          v-if="hasBatchReception(batch)"
                          class="ied-si__meta-group ied-si__meta-group--reception"
                        >
                          <span class="ied-si__tl-icon" aria-hidden="true">
                            <v-icon size="15">mdi-package-check</v-icon>
                          </span>
                          <span class="ied-si__tl-label">{{ $t('stockGoodsReceived') }}</span>
                          <time
                            class="ied-si__tl-date ied-num"
                            :datetime="intakeDatetimeAttr(batch.intakeDate)"
                          >{{ formatIntakeDateValue(batch.intakeDate) }}</time>
                          <template v-if="formatIntakeTimeValue(batch.intakeDate)">
                            <span class="ied-si__tl-dot" aria-hidden="true">·</span>
                            <bdi class="ied-si__tl-time ied-num">{{
                              formatIntakeTimeValue(batch.intakeDate)
                            }}</bdi>
                          </template>
                        </div>

                        <div class="ied-si__meta-spacer" aria-hidden="true" />

                        <div
                          v-if="hasBatchExpiry(batch)"
                          class="ied-si__meta-group ied-si__meta-group--expiry"
                          :class="`ied-si__tl-entry--${expiryTone(batch.expiryDate)}`"
                          tabindex="0"
                        >
                          <span class="ied-si__tl-icon" aria-hidden="true">
                            <v-icon size="15">{{
                              expiryTone(batch.expiryDate) === 'expired'
                                ? 'mdi-calendar-remove'
                                : 'mdi-calendar-clock'
                            }}</v-icon>
                          </span>
                          <span class="ied-si__tl-label">{{ $t('stockProductExpiry') }}</span>
                          <time
                            class="ied-si__tl-date ied-num"
                            :datetime="normalizeExpiry(batch.expiryDate)"
                          >{{ formatExpiryDateValue(batch.expiryDate) }}</time>
                          <span
                            v-if="expiryTone(batch.expiryDate) === 'soon'"
                            class="ied-si__tl-badge ied-si__tl-badge--soon"
                          >
                            <v-icon size="12" aria-hidden="true">mdi-alert-outline</v-icon>
                            {{ $t('expirySoon') }}
                          </span>
                          <span
                            v-else-if="expiryTone(batch.expiryDate) === 'expired'"
                            class="ied-si__tl-badge ied-si__tl-badge--expired"
                          >
                            <v-icon size="12" aria-hidden="true">mdi-alert-circle-outline</v-icon>
                            {{ $t('expiryExpired') }}
                          </span>
                          <span
                            v-if="expiryTone(batch.expiryDate) === 'soon'"
                            class="ied-si__tip"
                            role="tooltip"
                          >{{ formatExpiryDaysRemaining(batch.expiryDate) }}</span>
                        </div>
                      </div>
                    </div>

                    <div
                      v-else
                      :key="`edit-${batch.id}`"
                      class="ied-batch__edit"
                    >
                      <div class="ied-tray ied-tray--edit">
                        <div class="ied-tray__bar">
                          <span class="ied-batch__no ied-batch__no--inbar">
                            <span class="ied-num">#{{ inlineBatches.length - index }}</span>
                          </span>
                          <strong>{{ $t('editStockBatch') }}</strong>
                          <button
                            type="button"
                            class="ied-tray__close"
                            :aria-label="$t('cancel')"
                            @click.stop="cancelEditBatch"
                          >
                            <v-icon size="18">mdi-close</v-icon>
                          </button>
                        </div>
                        <div class="ied-tray__nums ied-tray__nums--edit">
                          <div class="ied-f">
                            <div class="ied-label">{{ $t('baseQty') }}</div>
                            <v-text-field
                              v-model.number="editingBatchForm.baseQuantity"
                              type="number"
                              :min="editBatchMinBase"
                              variant="outlined"
                              density="compact"
                              hide-details
                              class="ied-field ied-field--white ied-field--sm"
                              @update:model-value="onEditBatchBaseQty"
                            />
                          </div>
                          <div class="ied-f">
                            <div class="ied-label">{{ $t('availableQty') }}</div>
                            <v-text-field
                              :model-value="editingBatchForm.availableQuantity"
                              type="number"
                              variant="outlined"
                              density="compact"
                              hide-details
                              disabled
                              readonly
                              class="ied-field ied-field--white ied-field--sm"
                            />
                          </div>
                          <div class="ied-f">
                            <div class="ied-label">{{ $t('buyingPrice') }}</div>
                            <v-text-field
                              v-model.number="editingBatchForm.buyingPrice"
                              type="number"
                              min="0"
                              variant="outlined"
                              density="compact"
                              hide-details
                              class="ied-field ied-field--white ied-field--sm ied-field--seg"
                              :disabled="editingBatchForm.usedInReceipt"
                            >
                              <template #append-inner>
                                <div class="ied-seg ied-seg--sm" role="group" @mousedown.stop>
                                  <button
                                    type="button"
                                    :class="{ 'is-active': isDollarCurrency(editingBatchForm.buyingCurrency) }"
                                    :disabled="editingBatchForm.usedInReceipt"
                                    @click.stop="setBuyingCurrency(editingBatchForm, CurrencyEnum.DOLLAR)"
                                  >$</button>
                                  <button
                                    type="button"
                                    :class="{ 'is-active': !isDollarCurrency(editingBatchForm.buyingCurrency) }"
                                    :disabled="editingBatchForm.usedInReceipt"
                                    @click.stop="setBuyingCurrency(editingBatchForm, CurrencyEnum.LBP)"
                                  >LBP</button>
                                </div>
                              </template>
                            </v-text-field>
                          </div>
                          <div class="ied-f">
                            <div class="ied-label">{{ $t('buyingRate') }}</div>
                            <v-text-field
                              v-model.number="editingBatchForm.buyingRate"
                              type="number"
                              min="1"
                              variant="outlined"
                              density="compact"
                              hide-details
                              class="ied-field ied-field--white ied-field--sm"
                              :disabled="editingBatchForm.usedInReceipt"
                            />
                          </div>
                          <div class="ied-tray__actions">
                            <button
                              type="button"
                              class="ied-mini"
                              @click.stop="commitEditBatch"
                            >
                              <v-icon size="16">mdi-check</v-icon>
                              {{ $t('save') }}
                            </button>
                          </div>
                        </div>
                        <div v-if="editBatchSoldQty > 0" class="ied-qty-min">
                          {{ fillTranslation($t('stockQtyMinHint'), { min: editBatchMinBase, sold: editBatchSoldQty }) }}
                        </div>
                        <div class="ied-tray__meta">
                          <div class="ied-f">
                            <div class="ied-label">{{ $t('intakeDate') }}</div>
                            <p class="ied-intake-readonly">{{ formatIntakeChip(editingBatchForm.intakeDate) }}</p>
                          </div>
                          <div class="ied-f">
                            <div class="ied-label">
                              {{ $t('supplierName') }}
                              <span class="ied-opt-tag">{{ $t('optional') }}</span>
                            </div>
                            <div
                              class="ied-supplier"
                              :class="{ 'is-locked': editingBatchForm.supplierLocked }"
                              role="group"
                              :aria-label="$t('supplierName')"
                            >
                              <span class="ied-supplier__glyph">
                                <v-icon size="18">mdi-truck-outline</v-icon>
                              </span>
                              <v-text-field
                                v-model="editingBatchForm.supplierName"
                                :dir="lang.dir"
                                persistent-placeholder
                                :placeholder="$t('placeholderSupplier')"
                                variant="outlined"
                                density="compact"
                                hide-details
                                :disabled="editingBatchForm.supplierLocked"
                                class="ied-field ied-field--bare ied-supplier__input"
                              />
                            </div>
                            <p v-if="editingBatchForm.supplierLocked" class="ied-supplier-lock-hint">
                              {{ $t('supplierLockedMultiLine') }}
                            </p>
                          </div>
                          <div class="ied-f ied-expiry-block">
                            <div class="ied-label">
                              {{ $t('expiryDate') }}
                              <span class="ied-opt-tag">{{ $t('optional') }}</span>
                            </div>
                            <div class="ied-expiry-ctrl">
                              <PosDateInput
                                v-model="editingBatchForm.expiryDate"
                                :placeholder="$t('selectDatePlaceholder')"
                              />
                              <button
                                v-if="editingBatchForm.expiryDate"
                                type="button"
                                class="ied-expiry-ctrl__clear"
                                :aria-label="$t('clear')"
                                @click.stop="editingBatchForm.expiryDate = ''"
                              >
                                <v-icon size="16">mdi-close</v-icon>
                              </button>
                            </div>
                            <p
                              v-if="editingBatchForm.expiryDate"
                              class="ied-expiry-status"
                              :class="`ied-expiry-status--${expiryTone(editingBatchForm.expiryDate)}`"
                            >
                              {{ formatExpiryStatus(editingBatchForm.expiryDate) }}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Transition>
                </article>
              </div>
          </section>
          </div>

          <footer class="ied-foot">
            <button type="button" class="ied-btn ied-btn--ghost" @click.stop="closeDialog">
              {{ $t('cancel') }}
            </button>
            <button type="button" class="ied-btn ied-btn--primary" @click.stop="saveItem">
              <v-icon size="18">mdi-check</v-icon>
              {{ saveButtonLabel }}
            </button>
          </footer>
        </div>
      </div>
    </v-form>
  </v-dialog>

  <HardwareBarcodeListenDialog
    v-model="barcodeListenDialog"
    @scanned="applyScannedBarcode"
  />

  <v-dialog v-model="imagePreviewDialog" max-width="90vw" content-class="image-preview-modal">
    <div class="image-preview-wrapper">
      <button type="button" class="image-preview-close" @click="imagePreviewDialog = false">
        <v-icon>mdi-close</v-icon>
      </button>
      <v-img
        v-if="itemImagePreview"
        :src="itemImagePreview"
        contain
        max-height="90vh"
        class="image-preview-full"
      />
    </div>
  </v-dialog>

  <v-dialog
    v-model="cropperDialog"
    :max-width="cropperDialogMaxWidth"
    persistent
    content-class="cropper-dialog-content"
    :dir="lang.dir"
  >
    <ImageCropper
      v-if="imageToCrop"
      :image-src="imageToCrop"
      :dir="lang.dir"
      output-type="blob"
      :output-quality="0.9"
      @confirm="onCropComplete"
      @cancel="onCropCancel"
    />
  </v-dialog>
</template>

<script setup>
import { computed, getCurrentInstance, onMounted, onUnmounted, ref, watch } from 'vue'
import { useState } from '../store/state'
import ImageCropper from './ImageCropper.vue'
import PosAutocomplete from './PosAutocomplete.vue'
import PosDateInput from './PosDateInput.vue'
import HardwareBarcodeListenDialog from './HardwareBarcodeListenDialog.vue'
import ItemService from '../services/ItemService'
import StockItemService from '../services/StockItemService'
import { CurrencyEnum } from '../constants/enums'
import { isDollarCurrency, roundForCurrency } from '../constants/currency'
import {
  fillTranslation,
  minBaseQuantity,
  soldQuantity,
  stockMinQuantityMessage
} from '../utils/stockQty'
import { translateApiError } from '../utils/apiError'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  item: { type: Object, default: null },
  categories: { type: Array, default: () => [] },
  mode: {
    type: String,
    default: 'catalog',
    validator: (value) => ['catalog', 'intake'].includes(value)
  }
})

const emit = defineEmits(['update:modelValue', 'saved'])

const instance = getCurrentInstance()
const $t = instance?.appContext?.config?.globalProperties?.$t || ((key) => key)
const $notification = (msg, status, delay) =>
  instance?.appContext?.config?.globalProperties?.$notification?.(msg, status, delay)

const state = useState()
const lang = computed(() => ({
  lang: state.lang,
  dir: state.dir
}))

const itemFormRef = ref(null)
const itemImageInputRef = ref(null)
const categorySearch = ref('')
const barcodeListenDialog = ref(false)
const barcodeFieldDisabled = ref(false)
const itemImagePreview = ref(null)
const itemImageFile = ref(null)
const imagePreviewDialog = ref(false)
const sellingPriceError = ref(false)
const categorySelectError = ref('')
const cropperDialog = ref(false)
const imageToCrop = ref(null)
const viewportWidth = ref(0)
const inlineBatches = ref([])
/** Snapshot of batches as loaded from the API; used to diff stockChanges on save. */
const originalBatches = ref([])
const inlineStockLoading = ref(false)
const showInlineStockForm = ref(false)
const editingBatchId = ref(null)
const editingBatchForm = ref({})

function cloneBatches(list) {
  return JSON.parse(JSON.stringify(list || []))
}

function isLocalBatchId(id) {
  return !id || String(id).startsWith('local-')
}

function newLocalBatchId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const emptyItemForm = () => ({
  nameAr: '',
  nameEn: '',
  sellingPrice: 0,
  sellingCurrency: CurrencyEnum.DOLLAR,
  barcode: '',
  categoryId: null,
  image: null
})

const emptyOpeningStock = () => ({
  quantity: '',
  buyingPrice: '',
  buyingCurrency: CurrencyEnum.DOLLAR,
  buyingRate: Number(state.exchangeRate ?? 89500),
  supplierName: '',
  expiryDate: ''
})

const itemForm = ref(emptyItemForm())
const inlineStockForm = ref(emptyOpeningStock())
const inlineStockSubmitted = ref(false)

const isBlankNumber = (v) => v === '' || v === null || v === undefined || Number.isNaN(Number(v))
/** Red (required) state for the add-batch fields; shown after a failed add attempt, then live. */
const inlineStockQtyInvalid = computed(() =>
  inlineStockSubmitted.value &&
  (isBlankNumber(inlineStockForm.value.quantity) || Number(inlineStockForm.value.quantity) <= 0)
)
const inlineStockPriceInvalid = computed(() =>
  inlineStockSubmitted.value &&
  (isBlankNumber(inlineStockForm.value.buyingPrice) || Number(inlineStockForm.value.buyingPrice) < 0)
)

const isEditing = computed(() => !!props.item?.id)
const isSellingDollar = computed(() => isDollarCurrency(itemForm.value.sellingCurrency))
const cropperDialogMaxWidth = computed(() => (
  viewportWidth.value >= 1700 ? '900px' : '600px'
))
const saveButtonLabel = computed(() => {
  if (isEditing.value) return $t('update')
  if (props.mode === 'intake') return $t('addToBatch') || $t('save')
  return $t('save')
})

/** FIFO oldest batch = last in DESC list that still has available qty (receipt deduction order). */
const oldestBatch = computed(() => {
  if (!inlineBatches.value.length) return null
  const fifo = [...inlineBatches.value].reverse()
  return fifo.find((b) => Number(b.availableQuantity ?? 0) > 0) || fifo[0]
})

const oldestBatchProfitPercent = computed(() =>
  oldestBatch.value ? batchProfitPercent(oldestBatch.value) : null
)

const inlineStockProfitPercent = computed(() =>
  calcProfitPercent(
    itemForm.value.sellingPrice,
    itemForm.value.sellingCurrency,
    inlineStockForm.value.buyingPrice,
    inlineStockForm.value.buyingCurrency,
    inlineStockForm.value.buyingRate
  )
)

/** Profit shown beside the selling price: FIFO batch with remaining qty, if any. */
const headlineProfitPercent = computed(() => oldestBatchProfitPercent.value)

const selectedCategoryName = computed(() => {
  const category = (props.categories || []).find((c) => c.id === itemForm.value.categoryId)
  if (!category) return ''
  const [primary, fallback] = lang.value.lang === 'ar'
    ? [category.nameAr, category.nameEn]
    : [category.nameEn, category.nameAr]
  return primary || fallback || ''
})

const previewNames = computed(() => {
  const ar = (itemForm.value.nameAr || '').trim()
  const en = (itemForm.value.nameEn || '').trim()
  const [primary, secondary] = lang.value.lang === 'ar' ? [ar, en] : [en, ar]
  return primary ? { primary, secondary } : { primary: secondary, secondary: '' }
})

const previewPriceLabel = computed(() =>
  formatInlineMoney(itemForm.value.sellingPrice, itemForm.value.sellingCurrency)
)

/** Selling price expressed in the other currency at today's rate (hint under the price). */
const sellingCounterpartLabel = computed(() => {
  const amount = Number(itemForm.value.sellingPrice) || 0
  const rate = Number(state.exchangeRate) || 0
  if (amount <= 0 || rate <= 0) return ''
  const from = isSellingDollar.value ? CurrencyEnum.DOLLAR : CurrencyEnum.LBP
  const to = isSellingDollar.value ? CurrencyEnum.LBP : CurrencyEnum.DOLLAR
  return formatInlineMoney(convertAmountCurrency(amount, from, to, rate), to)
})

const stockTotals = computed(() => {
  let available = 0
  let base = 0
  for (const batch of inlineBatches.value) {
    available += Number(batch.availableQuantity ?? 0)
    base += Number(batch.baseQuantity ?? 0)
  }
  return { available, base, level: stockLevelPercent(available, base) }
})

function stockLevelPercent(available, base) {
  if (!(base > 0)) return 0
  return Math.max(0, Math.min(100, (available / base) * 100))
}

function batchLevel(batch) {
  return stockLevelPercent(Number(batch?.availableQuantity ?? 0), Number(batch?.baseQuantity ?? 0))
}

/** Normalize API / form expiry to `YYYY-MM-DD` or empty string. */
function normalizeExpiry(value) {
  if (value == null || value === '') return ''
  if (Array.isArray(value) && value.length >= 3) {
    const [y, m, d] = value
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  const s = String(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''
}

function expiryTone(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return 'none'
  const [y, m, d] = iso.split('-').map(Number)
  const exp = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  exp.setHours(0, 0, 0, 0)
  const days = Math.round((exp.getTime() - today.getTime()) / 86400000)
  if (days < 0) return 'expired'
  if (days <= 30) return 'soon'
  return 'ok'
}

function formatExpiryChip(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return $t('expiryDate')
  const tone = expiryTone(iso)
  if (tone === 'expired') return $t('expiryExpired')
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const formatted = date.toLocaleDateString(lang.value.lang === 'ar' ? 'ar-LB' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
  if (tone === 'soon') return `${formatted} · ${$t('expirySoon')}`
  return formatted
}

function formatIntakeChip(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString(lang.value.lang === 'ar' ? 'ar-LB' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function parseIntakeDate(value) {
  if (value == null || value === '') return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d
}

function intakeHasTimeComponent(value) {
  if (value == null || value === '') return false
  const s = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  if (Array.isArray(value)) return false
  return /T\d{2}:\d{2}| \d{1,2}:\d{2}/.test(s)
}

function formatNumericDate(date) {
  if (!date) return ''
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = date.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

function formatIntakeDateValue(value) {
  const d = parseIntakeDate(value)
  if (!d) return ''
  return formatNumericDate(d)
}

function formatIntakeTimeValue(value) {
  if (!intakeHasTimeComponent(value)) return ''
  const d = parseIntakeDate(value)
  if (!d) return ''
  return d.toLocaleTimeString(lang.value.lang === 'ar' ? 'ar-LB' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

function intakeDatetimeAttr(value) {
  const d = parseIntakeDate(value)
  if (!d) return undefined
  return d.toISOString()
}

function formatExpiryDateValue(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return formatNumericDate(new Date(y, m - 1, d))
}

function expiryDaysLeft(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  const exp = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  exp.setHours(0, 0, 0, 0)
  return Math.round((exp.getTime() - today.getTime()) / 86400000)
}

function formatExpiryDaysRemaining(value) {
  const days = expiryDaysLeft(value)
  if (days == null || days < 0) return ''
  return String($t('expiryDaysRemaining')).replace('{n}', String(days))
}

function hasBatchReception(batch) {
  return !!formatIntakeDateValue(batch?.intakeDate)
}

function hasBatchExpiry(batch) {
  return !!formatExpiryDateValue(batch?.expiryDate)
}

function hasBatchTimeline(batch) {
  return hasBatchReception(batch) || hasBatchExpiry(batch)
}

function isSupplierLocked(batch) {
  return Number(batch?.supplyLineCount ?? 1) > 1
}

/** Status line under the expiry PosDateInput (named field + tone). */
function formatExpiryStatus(value) {
  const tone = expiryTone(value)
  if (tone === 'expired') return $t('expiryExpired')
  if (tone === 'soon') return $t('expirySoon')
  if (tone === 'ok') return $t('expiryValid')
  return $t('expiryDate')
}

function levelTone(percent) {
  if (percent < 25) return 'low'
  if (percent < 60) return 'mid'
  return 'high'
}

function profitTone(value) {
  const n = Number(value)
  if (value == null || Number.isNaN(n) || n === 0) return 'neutral'
  return n > 0 ? 'up' : 'down'
}

function toUsd(amount, currency, rate) {
  const n = Number(amount ?? 0)
  if (isDollarCurrency(currency)) return n
  const r = Number(rate || state.exchangeRate || 1)
  return r > 0 ? n / r : 0
}

function calcProfitPercent(sellPrice, sellCurrency, buyPrice, buyCurrency, buyRate) {
  const buyUsd = toUsd(buyPrice, buyCurrency, buyRate)
  if (buyUsd <= 0) return null
  const sellUsd = toUsd(sellPrice, sellCurrency, state.exchangeRate)
  return ((sellUsd - buyUsd) / buyUsd) * 100
}

function batchProfitPercent(batch) {
  if (!batch) return null
  return calcProfitPercent(
    itemForm.value.sellingPrice,
    itemForm.value.sellingCurrency,
    batch.buyingPrice,
    batch.buyingCurrency,
    batch.buyingRate
  )
}

function formatProfit(value) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  const n = Number(value)
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)}%`
}

const categorySelectOptions = computed(() => {
  const q = (categorySearch.value || '').trim().toLowerCase()
  return (props.categories || [])
    .map((category) => ({
      id: category.id,
      name: lang.value.lang === 'ar' ? category.nameAr : category.nameEn
    }))
    .filter((category) => !q || (category.name || '').toLowerCase().includes(q))
})

const requiredRule = (value) => {
  if (value === null || value === undefined) return $t('fieldRequired')
  if (typeof value === 'string' && value.trim() === '') return $t('fieldRequired')
  if (typeof value === 'number' && (isNaN(value) || value < 0)) return $t('invalidValue')
  return true
}

const pricePositiveRule = (value) => {
  if (value === null || value === undefined || value === '') return $t('priceMustBeGreaterThanZero')
  const num = Number(value)
  if (isNaN(num) || num <= 0) return $t('priceMustBeGreaterThanZero')
  return true
}

function updateViewportWidth() {
  if (typeof window === 'undefined') return
  viewportWidth.value = window.innerWidth
}

function onCategorySelectSearch(query) {
  categorySearch.value = query || ''
}

function normalizeImageSource(image) {
  if (!image) return null
  if (typeof image !== 'string') return null
  return image.startsWith('data:') ? image : `data:image/jpeg;base64,${image}`
}

function resolveCurrency(value, legacyIsDollar) {
  if (value != null && value !== '') return Number(value)
  if (legacyIsDollar === false) return CurrencyEnum.LBP
  return CurrencyEnum.DOLLAR
}

function revokeObjectUrl(url) {
  if (typeof url === 'string' && url.startsWith('blob:')) {
    URL.revokeObjectURL(url)
  }
}

function getSellingPriceDisplayValue() {
  const value = itemForm.value.sellingPrice
  if (value == null || value === '') return value
  return roundForCurrency(value, itemForm.value.sellingCurrency)
}

function onSellingPriceInput(value) {
  sellingPriceError.value = false
  const parsed = parseFloat(value)
  if (isNaN(parsed)) {
    itemForm.value.sellingPrice = 0
    return
  }
  itemForm.value.sellingPrice = parsed
}

function validateSellingPrice() {
  const displayValue = getSellingPriceDisplayValue()
  if (pricePositiveRule(displayValue) !== true) {
    sellingPriceError.value = true
    return false
  }
  sellingPriceError.value = false
  if (itemForm.value.sellingPrice == null || isNaN(itemForm.value.sellingPrice)) {
    itemForm.value.sellingPrice = 0
    return true
  }
  itemForm.value.sellingPrice = roundForCurrency(itemForm.value.sellingPrice, itemForm.value.sellingCurrency)
  return true
}

function convertAmountCurrency(amount, from, to, rate) {
  const n = Number(amount) || 0
  const r = Number(rate) > 0 ? Number(rate) : 1
  if (from === to) return roundForCurrency(n, to)
  if (from === CurrencyEnum.DOLLAR && to === CurrencyEnum.LBP) {
    return roundForCurrency(n * r, CurrencyEnum.LBP)
  }
  if (from === CurrencyEnum.LBP && to === CurrencyEnum.DOLLAR) {
    return roundForCurrency(n / r, CurrencyEnum.DOLLAR)
  }
  return roundForCurrency(n, to)
}

function toggleSellingCurrency() {
  const rate = state.exchangeRate || 1
  const from = itemForm.value.sellingCurrency
  const to = from === CurrencyEnum.DOLLAR ? CurrencyEnum.LBP : CurrencyEnum.DOLLAR
  itemForm.value.sellingPrice = convertAmountCurrency(itemForm.value.sellingPrice, from, to, rate)
  itemForm.value.sellingCurrency = to
}

function setSellingCurrency(dollar) {
  if (isSellingDollar.value !== dollar) toggleSellingCurrency()
}

function setBuyingCurrency(form, currency) {
  if (!form || form.usedInReceipt) return
  form.buyingCurrency = currency
}

function triggerItemImagePick() {
  itemImageInputRef.value?.click()
}

async function onItemImageFileChange(event) {
  const input = event?.target
  const file = input?.files?.[0]
  if (!file) return

  revokeObjectUrl(imageToCrop.value)

  try {
    imageToCrop.value = URL.createObjectURL(file)
    cropperDialog.value = true
  } catch (error) {
    console.error('Error loading image for cropping:', error)
  }

  if (input) input.value = ''
}

function onCropComplete(croppedBlob) {
  revokeObjectUrl(itemImagePreview.value)
  itemImageFile.value = croppedBlob
  itemImagePreview.value = URL.createObjectURL(croppedBlob)
  revokeObjectUrl(imageToCrop.value)
  imageToCrop.value = null
  cropperDialog.value = false
}

function onCropCancel() {
  revokeObjectUrl(imageToCrop.value)
  imageToCrop.value = null
  cropperDialog.value = false
}

function removeItemImage() {
  revokeObjectUrl(itemImagePreview.value)
  itemForm.value.image = null
  itemImagePreview.value = null
  itemImageFile.value = null
  const input = itemImageInputRef.value
  if (input) input.value = ''
}

async function handleGenerateBarcode() {
  try {
    const response = await ItemService.generateBarcode()
    const barcode = response?.data?.data?.barcode
    if (barcode) {
      itemForm.value.barcode = barcode
      barcodeFieldDisabled.value = true
      $notification($t('barcodeGeneratedSuccessfully'), 'success')
    }
  } catch (error) {
    $notification(translateApiError(error, $t, 'errorGeneratingBarcode'), 'error')
  }
}

function openBarcodeListenDialog() {
  barcodeListenDialog.value = true
}

function applyScannedBarcode(code) {
  if (!code) return
  itemForm.value.barcode = code
  barcodeFieldDisabled.value = true
  $notification($t('barcodeCaptured'), 'success')
}

function openImagePreview() {
  if (itemImagePreview.value) imagePreviewDialog.value = true
}

function closeInlineStockForm() {
  showInlineStockForm.value = false
  inlineStockSubmitted.value = false
  inlineStockSubmitted.value = false
  inlineStockForm.value = emptyOpeningStock()
}

function toggleInlineStockForm() {
  if (showInlineStockForm.value) {
    closeInlineStockForm()
    return
  }
  cancelEditBatch()
  showInlineStockForm.value = true
  inlineStockSubmitted.value = false
  inlineStockForm.value = emptyOpeningStock()
}

function formatInlineMoney(amount, currency) {
  const numeric = Number(amount ?? 0)
  return isDollarCurrency(currency) ? `$${numeric.toFixed(2)}` : `${Math.round(numeric).toLocaleString('en-US')} LBP`
}

async function loadInlineBatches(itemId) {
  if (!itemId) {
    inlineBatches.value = []
    originalBatches.value = []
    return
  }
  inlineStockLoading.value = true
  try {
    const response = await StockItemService.getItemBatches(itemId)
    const rows = response?.data?.data || []
    inlineBatches.value = cloneBatches(rows)
    originalBatches.value = cloneBatches(rows)
  } catch {
    inlineBatches.value = []
    originalBatches.value = []
  } finally {
    inlineStockLoading.value = false
  }
}

/** Stage a new batch locally — sent with item save. */
function commitAddBatch() {
  inlineStockSubmitted.value = true
  if (inlineStockQtyInvalid.value || inlineStockPriceInvalid.value) {
    $notification($t('invalidStockLine'), 'error')
    return
  }
  const qty = Number(inlineStockForm.value.quantity)
  const rate = Number(inlineStockForm.value.buyingRate || state.exchangeRate || 89500)
  inlineBatches.value = [
    {
      id: newLocalBatchId(),
      _isNew: true,
      baseQuantity: qty,
      availableQuantity: qty,
      buyingPrice: Number(inlineStockForm.value.buyingPrice),
      buyingCurrency: inlineStockForm.value.buyingCurrency,
      buyingRate: rate,
      supplierName: (inlineStockForm.value.supplierName || '').trim() || null,
      expiryDate: normalizeExpiry(inlineStockForm.value.expiryDate) || null,
      usedInReceipt: false
    },
    ...inlineBatches.value
  ]
  showInlineStockForm.value = false
  inlineStockSubmitted.value = false
  inlineStockForm.value = emptyOpeningStock()
}

function startEditBatch(batch) {
  if (editingBatchId.value === batch.id) {
    cancelEditBatch()
    return
  }
  closeInlineStockForm()
  const base = Number(batch.baseQuantity ?? 0)
  const available = Number(batch.availableQuantity ?? 0)
  // Sold floor comes from the server snapshot so repeated local edits stay valid.
  const serverOrig = originalBatches.value.find((o) => o.id === batch.id)
  const floorBase = serverOrig ? Number(serverOrig.baseQuantity ?? 0) : base
  const floorAvailable = serverOrig ? Number(serverOrig.availableQuantity ?? 0) : available
  editingBatchId.value = batch.id
  editingBatchForm.value = {
    baseQuantity: base,
    availableQuantity: available,
    buyingPrice: Number(batch.buyingPrice ?? 0),
    buyingCurrency: batch.buyingCurrency ?? CurrencyEnum.DOLLAR,
    buyingRate: Number(batch.buyingRate ?? state.exchangeRate ?? 89500),
    supplierName: batch.supplierName ?? '',
    supplierLocked: isSupplierLocked(batch),
    intakeDate: batch.intakeDate || null,
    expiryDate: normalizeExpiry(batch.expiryDate),
    usedInReceipt: !!batch.usedInReceipt,
    originalBase: floorBase,
    originalAvailable: floorAvailable,
    listBase: base,
    listAvailable: available
  }
}

const editBatchSoldQty = computed(() =>
  soldQuantity(editingBatchForm.value.originalBase, editingBatchForm.value.originalAvailable)
)

const editBatchMinBase = computed(() =>
  minBaseQuantity(editingBatchForm.value.originalBase, editingBatchForm.value.originalAvailable)
)

function onEditBatchBaseQty(val) {
  const newBase = Number(val ?? 0)
  // Delta against the value currently shown in the list (last committed local edit).
  editingBatchForm.value.availableQuantity =
    Number(editingBatchForm.value.listAvailable || 0) +
    (newBase - Number(editingBatchForm.value.listBase || 0))
}

function cancelEditBatch() {
  editingBatchId.value = null
  editingBatchForm.value = {}
}

/** Apply edit to the local batch list — sent with item save. */
function commitEditBatch() {
  if (!editingBatchId.value) return
  const newBase = Number(editingBatchForm.value.baseQuantity)
  const soldQty = editBatchSoldQty.value
  const minBase = editBatchMinBase.value
  if (!Number.isFinite(newBase) || newBase < minBase || Number(editingBatchForm.value.availableQuantity) < 0) {
    $notification(stockMinQuantityMessage($t, minBase, soldQty), 'error')
    return
  }

  const idx = inlineBatches.value.findIndex((b) => b.id === editingBatchId.value)
  if (idx < 0) {
    cancelEditBatch()
    return
  }
  const prev = inlineBatches.value[idx]
  const next = {
    ...prev,
    baseQuantity: newBase,
    availableQuantity: Number(editingBatchForm.value.availableQuantity),
    expiryDate: normalizeExpiry(editingBatchForm.value.expiryDate) || null
  }
  if (!editingBatchForm.value.supplierLocked) {
    next.supplierName = (editingBatchForm.value.supplierName || '').trim() || null
  }
  if (!editingBatchForm.value.usedInReceipt) {
    next.buyingPrice = Number(editingBatchForm.value.buyingPrice)
    next.buyingCurrency = editingBatchForm.value.buyingCurrency
    next.buyingRate = Number(editingBatchForm.value.buyingRate || state.exchangeRate || 89500)
  }
  const copy = inlineBatches.value.slice()
  copy[idx] = next
  inlineBatches.value = copy
  cancelEditBatch()
}

function deleteBatchLocal(batch) {
  if (!batch) return
  if (batch.usedInReceipt) {
    $notification($t('stockBatchUsedInReceiptCannotDelete'), 'error')
    restoreReceiptLinkedBatch(batch.id)
    return
  }
  inlineBatches.value = inlineBatches.value.filter((b) => b.id !== batch.id)
}

/** Re-insert a receipt-linked batch if it was removed from the working list. */
function restoreReceiptLinkedBatch(batchId) {
  if (!batchId || isLocalBatchId(batchId)) return
  if (inlineBatches.value.some((b) => b.id === batchId)) return
  const orig = originalBatches.value.find((b) => b.id === batchId)
  if (orig) {
    inlineBatches.value = [cloneBatches([orig])[0], ...inlineBatches.value]
  }
}

function restoreMissingReceiptBatches() {
  const missing = originalBatches.value.filter(
    (o) => o.usedInReceipt && !inlineBatches.value.some((b) => b.id === o.id)
  )
  if (!missing.length) return
  inlineBatches.value = [...cloneBatches(missing), ...inlineBatches.value]
}

function batchChanged(current, original) {
  if (!original) return true
  const curSupplier = (current.supplierName || '').trim() || null
  const origSupplier = (original.supplierName || '').trim() || null
  const curExpiry = normalizeExpiry(current.expiryDate) || null
  const origExpiry = normalizeExpiry(original.expiryDate) || null
  if (Number(current.baseQuantity) !== Number(original.baseQuantity)) return true
  if (!isSupplierLocked(current) && curSupplier !== origSupplier) return true
  if (curExpiry !== origExpiry) return true
  if (current.usedInReceipt) return false
  if (Number(current.buyingPrice) !== Number(original.buyingPrice)) return true
  if (current.buyingCurrency !== original.buyingCurrency) return true
  if (Number(current.buyingRate) !== Number(original.buyingRate)) return true
  return false
}

function buildStockChanges() {
  restoreMissingReceiptBatches()
  const originals = originalBatches.value
  const current = inlineBatches.value
  const deleteIds = []
  const upserts = []

  for (const orig of originals) {
    if (current.some((b) => b.id === orig.id)) continue
    if (orig.usedInReceipt) continue
    deleteIds.push(orig.id)
  }

  for (const batch of current) {
    if (batch._isNew || isLocalBatchId(batch.id)) {
      const baseQuantity = Number(batch.baseQuantity)
      if (!(baseQuantity > 0)) continue
      upserts.push({
        baseQuantity,
        buyingPrice: Number(batch.buyingPrice),
        buyingCurrency: batch.buyingCurrency,
        buyingRate: Number(batch.buyingRate || state.exchangeRate || 89500),
        supplierName: (batch.supplierName || '').trim() || null,
        expiryDate: normalizeExpiry(batch.expiryDate) || null
      })
      continue
    }
    const orig = originals.find((o) => o.id === batch.id)
    if (!batchChanged(batch, orig)) continue
    const row = {
      id: batch.id,
      baseQuantity: Number(batch.baseQuantity),
      expiryDate: normalizeExpiry(batch.expiryDate) || null
    }
    if (!isSupplierLocked(batch)) {
      row.supplierName = (batch.supplierName || '').trim() || null
    }
    if (!batch.usedInReceipt) {
      row.buyingPrice = Number(batch.buyingPrice)
      row.buyingCurrency = batch.buyingCurrency
      row.buyingRate = Number(batch.buyingRate || state.exchangeRate || 89500)
    }
    upserts.push(row)
  }

  if (!upserts.length && !deleteIds.length) return null
  return { upserts, deleteIds }
}

function resetDialogState() {
  revokeObjectUrl(itemImagePreview.value)
  revokeObjectUrl(imageToCrop.value)
  barcodeListenDialog.value = false
  barcodeFieldDisabled.value = false
  imagePreviewDialog.value = false
  cropperDialog.value = false
  imageToCrop.value = null
  itemForm.value = emptyItemForm()
  itemImagePreview.value = null
  itemImageFile.value = null
  sellingPriceError.value = false
  editingBatchId.value = null
  editingBatchForm.value = {}
  categorySelectError.value = ''
  categorySearch.value = ''
  inlineBatches.value = []
  originalBatches.value = []
  inlineStockLoading.value = false
  showInlineStockForm.value = false
  inlineStockSubmitted.value = false
  inlineStockForm.value = emptyOpeningStock()
  if (itemImageInputRef.value) itemImageInputRef.value.value = ''
}

function initializeDialog() {
  resetDialogState()
  if (props.item) {
    itemForm.value = {
      nameAr: props.item.nameAr ?? '',
      nameEn: props.item.nameEn ?? '',
      sellingPrice: Number(props.item.sellingPrice ?? 0),
      sellingCurrency: resolveCurrency(props.item.sellingCurrency, props.item.isSellingPriceDollar),
      barcode: props.item.barcode ?? '',
      categoryId: props.item.categoryId ?? null,
      image: props.item.image ?? null
    }
    itemImagePreview.value = normalizeImageSource(props.item.image)
    void loadInlineBatches(props.item.id)
  } else {
    const currency = state.currency === 'LBP' ? CurrencyEnum.LBP : CurrencyEnum.DOLLAR
    itemForm.value = {
      ...emptyItemForm(),
      sellingCurrency: currency
    }
  }
}

function closeDialog() {
  emit('update:modelValue', false)
}

function onDialogModelUpdate(value) {
  emit('update:modelValue', value)
}

async function saveItem() {
  categorySelectError.value = itemForm.value.categoryId ? '' : `${$t('category')} *`
  const sellingPriceValid = validateSellingPrice()
  const { valid } = await itemFormRef.value?.validate() ?? { valid: false }
  if (!valid || !sellingPriceValid || categorySelectError.value) return

  try {
    const itemPayload = {
      nameAr: itemForm.value.nameAr,
      nameEn: itemForm.value.nameEn,
      barcode: itemForm.value.barcode,
      categoryId: itemForm.value.categoryId,
      sellingPrice: itemForm.value.sellingPrice,
      sellingCurrency: itemForm.value.sellingCurrency
    }

    const stockChanges = buildStockChanges()
    const imageFile = itemImageFile.value || null
    let response

    if (isEditing.value) {
      response = await ItemService.updateItem(props.item.id, itemPayload, imageFile, stockChanges)
    } else {
      response = await ItemService.createItem(itemPayload, imageFile, stockChanges)
    }

    const responseData = response?.data?.data
    const savedItem = isEditing.value ? responseData : responseData?.item
    const createdStocks = responseData?.stocks || (responseData?.stock ? [responseData.stock] : [])
    const createdWithStock = !isEditing.value && createdStocks.length > 0
    const openingStockPayload = stockChanges?.upserts?.[0] || null

    if (response?.data?.success && savedItem?.id) {
      emit('saved', {
        item: savedItem,
        ...(isEditing.value
          ? {}
          : {
              openingStock: openingStockPayload,
              openingStocks: stockChanges?.upserts || [],
              createdWithStock
            })
      })
      closeDialog()
      return
    }

    $notification($t('itemSaveFailed'), 'error')
  } catch (error) {
    $notification(translateApiError(error, $t, 'errorSavingItem'), 'error')
  }
}

watch(
  () => [props.modelValue, props.item?.id],
  ([open]) => {
    if (open) {
      initializeDialog()
    } else {
      resetDialogState()
    }
  },
  { immediate: true }
)

onMounted(() => {
  updateViewportWidth()
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', updateViewportWidth)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', updateViewportWidth)
  }
  resetDialogState()
})
</script>

<style scoped>
/* Soft studio — calm tokens; media rail + form pane */
.ied {
  --ink: #16363a;
  --ink-soft: #33555a;
  --muted: #5f7a7e;
  --line: #e3ecef;
  --line-strong: #cfdfe2;
  --soft: #f4f8f9;
  --teal: #197783;
  --teal-bright: #32d8ee;
  --teal-wash: rgba(25, 119, 131, 0.08);
  --brand-grad: linear-gradient(135deg, var(--teal), var(--teal-bright));
  --meter-grad: linear-gradient(90deg, var(--teal), var(--teal-bright));
  --focus: inset 0 0 0 1.5px #197783, 0 0 0 3px rgba(25, 119, 131, 0.12);
  --mono: ui-monospace, 'SF Mono', 'Cascadia Mono', Consolas, monospace;

  --rail-w: 17rem;

  display: grid;
  grid-template-columns: var(--rail-w) minmax(0, 1fr);
  align-items: start;
  width: 100%;
  /* Fit content; only cap when the viewport / limit is shorter. */
  height: fit-content;
  /* Landscape shell; bumped again on ≥1600px (see media query). */
  max-height: min(calc(100vh - 48px), 44rem);
  background-color: #ffffff;
  /* Keep rail tint for the full column even when rail content is shorter. */
  background-image: linear-gradient(180deg, #f2fafb 0%, #eef5f7 100%);
  background-size: var(--rail-w) 100%;
  background-repeat: no-repeat;
  background-position: left top;
  border: 1px solid var(--line);
  border-radius: 22px;
  overflow: hidden;
  color: var(--ink);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.18);
}

.ied[dir='rtl'] {
  text-align: right;
  background-position: right top;
}

.ied button {
  font-family: inherit;
}

.ied-num {
  display: inline-block;
  direction: ltr;
  unicode-bidi: isolate;
  font-variant-numeric: tabular-nums;
}

.ied-hidden-input {
  display: none;
}

/* ── Soft media rail (image lives here) ── */
.ied-rail {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.1rem 1rem 1rem;
  /* Column tint lives on .ied; keep a soft glow on the content stack only. */
  background: radial-gradient(circle at 12% 0%, rgba(50, 216, 238, 0.12), transparent 42%);
  border-inline-end: 1px solid var(--line);
  align-self: start;
  width: 100%;
  min-height: 0;
  max-height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
}

.ied-rail__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}

.ied-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.45);
  animation: ied-pulse 1.8s ease infinite;
}

.ied-shot {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  max-height: 13.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border-radius: 16px;
  border: 1.5px dashed rgba(25, 119, 131, 0.28);
  background: #ffffff;
  color: var(--teal);
  cursor: pointer;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06), 0 10px 24px rgba(15, 23, 42, 0.06);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.ied-shot:hover {
  border-color: var(--teal);
}

.ied-shot.has-image {
  border-style: solid;
  border-color: var(--line);
  cursor: zoom-in;
}

.ied-shot__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.ied-shot__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--teal-wash);
  color: var(--teal);
}

.ied-shot__text {
  font-size: 0.78rem;
  font-weight: 700;
}

.ied-shot__actions {
  position: absolute;
  inset-inline: 0;
  bottom: 0.55rem;
  z-index: 2;
  display: flex;
  justify-content: center;
  gap: 0.35rem;
}

.ied-shot-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--teal);
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
  transition: background 0.18s ease, color 0.18s ease;
}

.ied-shot-btn:hover {
  background: #ffffff;
  color: var(--ink);
}

.ied-shot-btn--danger:hover {
  color: #b43333;
}

.ied-preview {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.ied-preview__name {
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.25;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.ied-preview__alt {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.ied-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  width: fit-content;
  max-width: 100%;
  margin-top: 0.15rem;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid var(--line);
  color: var(--teal);
  font-size: 0.72rem;
  font-weight: 700;
}

.ied-tag span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ied-preview__price {
  margin-top: 0.35rem;
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--ink);
}

.ied-preview__barcode {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 700;
}

.ied-skeleton {
  border-radius: 8px;
  background: rgba(25, 119, 131, 0.08);
}

.ied-skeleton--lg {
  height: 1.2rem;
  width: 75%;
}

.ied-skeleton--sm {
  height: 1rem;
  width: 42%;
  border-radius: 999px;
}

.ied-rail__stock {
  /* Stay under the preview — do not pin to the rail foot (creates a void on tall shells). */
  margin-top: 0.35rem;
  padding: 0.75rem;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.ied-rail__stock-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.45rem;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--muted);
}

.ied-rail__stock-head strong {
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--ink);
}

.ied-rail__stock-head small {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--muted);
}

.ied-meter--rail {
  height: 6px;
  background: var(--soft);
}

.ied-meter--rail span {
  background: var(--meter-grad);
}

.ied-main {
  display: flex;
  flex-direction: column;
  align-self: stretch;
  min-width: 0;
  min-height: 0;
  max-height: min(calc(100vh - 48px), 44rem);
  overflow: hidden;
  background: #ffffff;
}

/* ── Header (matches label dialog) ── */
.ied-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.95rem 1.25rem;
  border-bottom: 1px solid var(--line);
  background:
    radial-gradient(circle at 0% 0%, rgba(50, 216, 238, 0.08), transparent 45%),
    linear-gradient(180deg, #f6fcfd, #ffffff);
}

.ied-head__orb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 14px;
  color: #ffffff;
  background: linear-gradient(135deg, var(--teal), var(--teal-bright));
  box-shadow: 0 8px 18px rgba(25, 119, 131, 0.22);
  flex-shrink: 0;
}

.ied-head__titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.ied-head__titles h2 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--ink);
}

.ied-head__titles small {
  font-size: 0.8rem;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ied-chip {
  flex-shrink: 0;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  background: var(--teal-wash);
  color: var(--teal);
  font-size: 0.75rem;
  font-weight: 700;
}

.ied-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1.5px solid transparent;
  background:
    linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #d5e3e6, #e4edef) border-box;
  color: var(--muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.2s ease, background 0.2s ease;
}

.ied-close:hover {
  color: var(--pos-danger, #c42f2f);
  border: 1.5px solid transparent;
  background:
    linear-gradient(var(--pos-danger-tint, #fde9e9), var(--pos-danger-tint, #fde9e9)) padding-box,
    var(--pos-danger-grad, linear-gradient(135deg, #c42f2f, #f07171)) border-box;
  box-shadow: none;
}

/* ── Body ── */
.ied-body {
  /* Content-sized when the shell is short; scrolls when the shell hits max-height. */
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
  padding: 1.05rem 1.25rem 1.15rem;
  background: var(--soft);
  scrollbar-width: thin;
  scrollbar-color: rgba(25, 119, 131, 0.3) transparent;
}

.ied-body > * {
  flex-shrink: 0;
}

.ied-foot {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.55rem;
  padding: 0.7rem 1.15rem 0.85rem;
  border-top: 1px solid var(--line);
  background: #ffffff;
}

/* ── Fields ── */
.ied-f {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.ied-label {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--muted);
}

.ied-label i {
  font-style: normal;
  font-weight: 800;
  color: #ef5b5b;
}

.ied-qty-min {
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.35;
  color: #9a5b12;
}

.ied-field :deep(.v-field) {
  border-radius: 12px;
  background: #ffffff;
  box-shadow: inset 0 0 0 1px var(--line);
  transition: box-shadow 0.18s ease;
}

.ied-field :deep(.v-field__outline) {
  display: none;
}

.ied-field :deep(.v-field__input) {
  min-height: 42px;
  height: 42px;
  padding-top: 0;
  padding-bottom: 0;
  padding-inline: 0.85rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--ink);
}

.ied-field :deep(input::placeholder) {
  color: #9bb0b4;
  font-weight: 500;
  opacity: 1;
}

.ied-field :deep(.v-field:hover) {
  box-shadow: inset 0 0 0 1px #c5d7db;
}

.ied-field :deep(.v-field.v-field--focused) {
  box-shadow: var(--focus);
}

.ied-field :deep(.v-field.v-field--error) {
  background: #fff6f6;
  box-shadow: inset 0 0 0 1.5px #ef4444;
}

.ied-field :deep(.v-input__details) {
  min-height: 0;
  padding: 0.25rem 0.3rem 0;
}

.ied-field :deep(.v-messages__message) {
  font-size: 0.72rem;
  color: #e04848;
}

.ied-field :deep(input[type='number']) {
  -moz-appearance: textfield;
  appearance: textfield;
}

.ied-field :deep(input[type='number']::-webkit-outer-spin-button),
.ied-field :deep(input[type='number']::-webkit-inner-spin-button) {
  -webkit-appearance: none;
  margin: 0;
}

.ied-field--sm :deep(.v-field__input) {
  min-height: 40px;
  height: 40px;
}

.ied-field--white :deep(.v-field),
.ied-field--white :deep(.v-field:hover) {
  background: #ffffff;
}

.ied-field--white :deep(.v-field--disabled) {
  opacity: 0.62;
}

.ied-field--seg :deep(.v-field__append-inner) {
  align-items: center;
  padding-top: 0;
  padding-inline-end: 0.35rem;
}

.ied-ac :deep(.pos-ac__field) {
  min-height: 42px;
  border: 0;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: inset 0 0 0 1px var(--line);
}

.ied-ac :deep(.pos-ac__field:hover) {
  box-shadow: inset 0 0 0 1px #c5d7db;
}

.ied-ac :deep(.pos-ac__field.pos-ac__field--locked) {
  background: rgba(25, 119, 131, 0.05) !important;
  box-shadow: inset 0 0 0 1px rgba(25, 119, 131, 0.18);
}

.ied-ac :deep(.pos-ac__field.pos-ac__field--error) {
  background: #fff6f6;
  box-shadow: inset 0 0 0 1.5px #ef4444;
}

.ied-ac :deep(.pos-ac__field.pos-ac__field--open) {
  background: #ffffff !important;
  box-shadow: var(--focus) !important;
}

.ied-ac :deep(.pos-ac__input) {
  font-size: 0.9rem;
  font-weight: 600;
}

.ied-ac :deep(.pos-ac__error) {
  margin-top: 0.25rem;
  font-size: 0.72rem;
  color: #e04848;
}

/* ── Identity: names + category only (image is on the rail) ── */
.ied-identity {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.05rem 1.1rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.ied-names {
  flex: 2.1 1 0;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.ied-category {
  flex: 1 1 0;
  min-width: 10.5rem;
}

/* ── Barcode command bar ── */
.ied-barcode {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.3rem;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: inset 0 0 0 1px var(--line);
  transition: box-shadow 0.18s ease;
}

.ied-barcode:focus-within {
  box-shadow: var(--focus);
}

.ied-barcode:has(.v-input--error) {
  background: #fff6f6;
  box-shadow: inset 0 0 0 1.5px #ef4444;
}

.ied-barcode__glyph {
  display: grid;
  place-items: center;
  flex: 0 0 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--soft);
  color: var(--teal);
}

.ied-barcode.is-locked .ied-barcode__glyph {
  background: var(--teal-wash);
}

.ied-barcode__input {
  flex: 1 1 auto;
  min-width: 0;
}

.ied-field--bare :deep(.v-field),
.ied-field--bare :deep(.v-field:hover),
.ied-field--bare :deep(.v-field.v-field--focused),
.ied-field--bare :deep(.v-field.v-field--error) {
  background: transparent;
  box-shadow: none;
}

.ied-field--bare :deep(.v-field--disabled) {
  opacity: 1;
}

.ied-field--bare :deep(.v-field__input) {
  min-height: 38px;
  height: 38px;
  padding-inline: 0.3rem;
}

.ied-field--bare :deep(input.v-field__input:not(:placeholder-shown)) {
  font-family: var(--mono);
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

/* Arabic: values sit on the right; numbers keep LTR digit order */
.ied[dir='rtl'] .ied-barcode__input :deep(.v-field__input),
.ied[dir='rtl'] .ied-barcode__input :deep(input),
.ied[dir='rtl'] .ied-tray .ied-field:not(.ied-field--seg) :deep(.v-field__input),
.ied[dir='rtl'] .ied-tray .ied-field:not(.ied-field--seg) :deep(input),
.ied[dir='rtl'] .ied-price__input {
  direction: ltr;
  text-align: right;
  unicode-bidi: isolate;
}

/* Buying price: currency stays on the left (append-end in RTL); value on the right */
.ied[dir='rtl'] .ied-field--seg :deep(.v-field) {
  direction: rtl;
}

.ied[dir='rtl'] .ied-field--seg :deep(.v-field__input),
.ied[dir='rtl'] .ied-field--seg :deep(input) {
  direction: ltr;
  text-align: right;
  unicode-bidi: isolate;
}

.ied[dir='rtl'] .ied-supplier__input :deep(.v-field__input),
.ied[dir='rtl'] .ied-supplier__input :deep(input) {
  direction: rtl;
  text-align: right;
}

.ied[dir='rtl'] .ied-expiry-ctrl :deep(.pos-date-display) {
  direction: ltr;
  text-align: right;
  unicode-bidi: isolate;
}

.ied-field--bare :deep(.v-input__details) {
  padding: 0 0.3rem 0.2rem;
}

.ied-barcode__actions {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  flex-shrink: 0;
}

.ied-soft-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 38px;
  padding: 0 0.7rem;
  border: 0;
  border-radius: 10px;
  background: var(--soft);
  color: var(--teal);
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.18s ease;
}

.ied-soft-btn:hover {
  background: rgba(25, 119, 131, 0.14);
}

.ied-soft-btn--teal {
  background: var(--teal-wash);
}

/* ── Price + quiet profit ── */
.ied-price {
  display: flex;
  align-items: stretch;
  gap: 0.9rem;
  padding: 1.05rem 1.1rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.ied-price__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.ied-price__well {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 52px;
  padding-inline: 0.9rem 0.4rem;
  border-radius: 12px;
  background: var(--soft);
  box-shadow: inset 0 0 0 1px var(--line);
  transition: box-shadow 0.18s ease;
}

.ied-price__well:focus-within {
  background: #ffffff;
  box-shadow: var(--focus);
}

.ied-price.has-error .ied-price__well {
  background: #fff6f6;
  box-shadow: inset 0 0 0 1.5px #ef4444;
}

.ied-price__input {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  font-family: inherit;
  font-size: 1.45rem;
  font-weight: 800;
  color: var(--ink);
  text-align: start;
  font-variant-numeric: tabular-nums;
  -moz-appearance: textfield;
  appearance: textfield;
}

.ied-price__input::-webkit-outer-spin-button,
.ied-price__input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.ied-price__input::placeholder {
  color: #b7c7ca;
}

.ied-price__hint {
  min-height: 1rem;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--muted);
}

.ied-price__error {
  color: #e04848;
}

.ied-seg {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: #ffffff;
  box-shadow: inset 0 0 0 1px var(--line);
  flex-shrink: 0;
}

.ied-seg button {
  min-width: 2.5rem;
  height: 32px;
  padding: 0 0.55rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease;
}

.ied-seg button.is-active {
  background: var(--brand-grad);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(25, 119, 131, 0.28);
}

.ied-seg button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.ied-seg--sm {
  padding: 2px;
  border-radius: 8px;
  box-shadow: none;
  background: var(--soft);
}

.ied-seg--sm button {
  min-width: 1.9rem;
  height: 24px;
  padding: 0 0.4rem;
  border-radius: 6px;
  font-size: 0.68rem;
}

.ied-profit {
  position: relative;
  flex: 0 0 8.5rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.7rem 0.85rem;
  border-radius: 12px;
  background: var(--soft);
  border: 1px solid var(--line);
  color: var(--ink-soft);
}

.ied-profit--up {
  background: #eef8f3;
  border-color: #d5ebe0;
  color: #0b6b48;
}

.ied-profit--down {
  background: #faf0f0;
  border-color: #efd6d6;
  color: #b43333;
}

.ied-profit__label {
  font-size: 0.7rem;
  font-weight: 700;
  color: inherit;
  opacity: 0.8;
}

.ied-profit strong {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.1;
}

/* ── Stock ── */
.ied-stock {
  display: flex;
  flex-direction: column;
  padding: 1.05rem 1.1rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid var(--line);
}

.ied-stock__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  margin-bottom: 0.9rem;
}

.ied-stock__title {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}

.ied-stock__title h3 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--ink);
}

.ied-stock__glyph {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--teal-wash);
  color: var(--teal);
  flex-shrink: 0;
}

.ied-count {
  display: inline-grid;
  place-items: center;
  min-width: 1.4rem;
  height: 1.4rem;
  padding: 0 0.4rem;
  border-radius: 999px;
  background: var(--teal-wash);
  color: var(--teal);
  font-size: 0.7rem;
  font-weight: 800;
}

.ied-add {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  height: 32px;
  padding-inline: 0.55rem 0.75rem;
  border: 0;
  border-radius: 999px;
  background: var(--teal-wash);
  color: var(--teal);
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.18s ease, color 0.18s ease;
}

.ied-add:hover {
  background: rgba(25, 119, 131, 0.14);
}

.ied-add.is-open {
  background: var(--soft);
  color: var(--ink-soft);
  box-shadow: inset 0 0 0 1px var(--line);
}

.ied-tray-wrap {
  padding-bottom: 0.65rem;
}

.ied-tray__bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}

.ied-tray__bar strong {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--ink);
}

.ied-tray__close {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  border: 1.5px solid transparent;
  border-radius: 9px;
  background:
    linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #d5e3e6, #e4edef) border-box;
  color: var(--muted);
  box-shadow: none;
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}

.ied-tray__close:hover {
  color: var(--pos-danger, #c42f2f);
  border: 1.5px solid transparent;
  background:
    linear-gradient(var(--pos-danger-tint, #fde9e9), var(--pos-danger-tint, #fde9e9)) padding-box,
    var(--pos-danger-grad, linear-gradient(135deg, #c42f2f, #f07171)) border-box;
  box-shadow: none;
}

.ied-batch__no--inbar {
  flex-shrink: 0;
}

.ied-tray {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.75rem;
  border-radius: 12px;
  background: var(--soft);
  box-shadow: inset 0 0 0 1px var(--line-strong, #cfdfe2);
}

.ied-tray__nums {
  display: grid;
  align-items: end;
  gap: 0.65rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ied-tray__nums--add {
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.25fr) minmax(0, 1fr) auto;
}

.ied-tray__nums--edit {
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 0.9fr) minmax(0, 1.2fr) minmax(0, 0.9fr) auto;
}

.ied-tray__meta {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(11.5rem, 0.9fr);
  gap: 0.65rem;
  align-items: start;
}

.ied-supplier {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  padding: 0.3rem;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: inset 0 0 0 1px var(--line);
  transition: box-shadow 0.18s ease;
}

/* Labeled expiry — PosDateInput keeps its own look; label names the field */
.ied-expiry-block {
  min-width: 0;
}

.ied-opt-tag {
  margin-inline-start: 0.35rem;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background: #ffffff;
  color: var(--muted);
  font-size: 0.64rem;
  font-weight: 700;
  box-shadow: inset 0 0 0 1px var(--line);
  vertical-align: middle;
}

.ied-expiry-ctrl {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.ied-expiry-ctrl :deep(.pos-date-input) {
  flex: 1 1 auto;
  min-width: 0;
}

.ied-expiry-ctrl :deep(.pos-date-field) {
  min-height: 42px;
  width: 100%;
}

.ied-expiry-ctrl__clear {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 9px;
  background: #ffffff;
  color: var(--muted);
  box-shadow: inset 0 0 0 1px var(--line);
  cursor: pointer;
}

.ied-expiry-ctrl__clear:hover {
  color: var(--ink-soft);
  background: var(--soft);
}

.ied-expiry-status {
  margin: 0.2rem 0 0;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--muted);
}

.ied-expiry-status--ok {
  color: #087a50;
}

.ied-expiry-status--soon {
  color: #a35405;
}

.ied-expiry-status--expired {
  color: #c42f2f;
}

.ied-supplier:focus-within {
  box-shadow: var(--focus);
}

.ied-supplier__glyph {
  display: grid;
  place-items: center;
  flex: 0 0 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--teal-wash);
  color: var(--teal);
}

.ied-supplier__input {
  flex: 1 1 auto;
  min-width: 0;
}

.ied-supplier__input :deep(.v-field__input) {
  min-height: 36px;
  height: 36px;
  padding-inline: 0.25rem;
  font-size: 0.88rem;
  font-weight: 600;
}

.ied-supplier__opt {
  flex-shrink: 0;
  margin-inline-end: 0.35rem;
  padding: 0.18rem 0.5rem;
  border-radius: 999px;
  background: var(--soft);
  color: var(--muted);
  font-size: 0.66rem;
  font-weight: 700;
  white-space: nowrap;
}


.ied-tray__actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  height: 40px;
}

.ied-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  height: 40px;
  padding: 0 0.9rem;
  border: 0;
  border-radius: 10px;
  background: var(--brand-grad);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(25, 119, 131, 0.22);
}

.ied-mini:hover:not(:disabled) {
  filter: brightness(1.05);
  box-shadow: 0 6px 16px rgba(25, 119, 131, 0.28);
}

.ied-mini:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ied-mini--ghost {
  background: #ffffff;
  color: var(--ink-soft);
  box-shadow: inset 0 0 0 1px var(--line);
  filter: none;
}

.ied-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 0.55rem;
  border-radius: 999px;
  background: var(--soft);
  color: var(--ink-soft);
  font-size: 0.74rem;
  font-weight: 800;
  white-space: nowrap;
}

/* Black hover tip (replaces native square title tooltip) */
.ied-tip {
  position: relative;
}

.ied-tip__bubble {
  position: absolute;
  bottom: calc(100% + 0.35rem);
  inset-inline-start: 50%;
  transform: translateX(-50%);
  padding: 0.3rem 0.55rem;
  border-radius: 8px;
  background: #0f172a;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 20;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.28);
  transition: opacity 0.15s ease, visibility 0.15s ease;
}

.ied[dir='rtl'] .ied-tip__bubble {
  transform: translateX(50%);
}

.ied-tip:hover .ied-tip__bubble {
  opacity: 1;
  visibility: visible;
}

.ied-pill--up {
  background: #eef8f3;
  color: #0b6b48;
}

.ied-pill--down {
  background: #faf0f0;
  color: #b43333;
}

.ied-batches {
  container-type: inline-size;
  container-name: inventory;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ied-batch {
  box-sizing: border-box;
  width: 100%;
  height: auto;
  padding: 0;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e1ebef;
  box-shadow: 0 2px 5px rgba(15, 67, 77, 0.025);
  overflow: visible;
  transition:
    border-color 180ms ease,
    box-shadow 180ms ease;
}

.ied-batch:hover:not(.is-editing) {
  background: #ffffff;
  border-color: #a9d8de;
  box-shadow: 0 3px 10px rgba(15, 118, 130, 0.055);
}

.ied-batch.is-editing {
  background: #f0fdfa;
  border-color: #14b8a6;
  box-shadow: 0 0 0 2px rgba(20, 184, 166, 0.08);
  padding: 0;
}

.ied-batch.is-editing .ied-tray--edit {
  margin: 0;
}

/* Inline swaps (add tray + summary ↔ edit) */
.ied-expand-enter-active,
.ied-expand-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.ied-expand-enter-from,
.ied-expand-leave-to {
  opacity: 0;
  transform: translateY(-0.4rem);
}

.ied-swap-enter-active,
.ied-swap-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ied-swap-enter-from {
  opacity: 0;
  transform: translateY(0.3rem);
}

.ied-swap-leave-to {
  opacity: 0;
  transform: translateY(-0.3rem);
}

.ied-intake-readonly {
  margin: 0;
  min-height: 36px;
  display: flex;
  align-items: center;
  padding: 0 0.65rem;
  border-radius: 10px;
  background: #f3f8f9;
  color: #16363a;
  font-size: 0.84rem;
  font-weight: 650;
}

.ied-supplier.is-locked {
  opacity: 0.72;
}

.ied-supplier-lock-hint {
  margin: 0.25rem 0 0;
  font-size: 0.72rem;
  color: #5f7a7e;
  line-height: 1.3;
}

.ied-batch__no {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #dce7ec;
  color: #64748b;
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
  box-shadow: none;
}

.ied-used {
  margin-inline-start: 6px;
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  background: #fef3c7;
  color: #b45309;
  font-size: 0.66rem;
  font-weight: 800;
  white-space: nowrap;
}

.ied-meter {
  height: 5px;
  border-radius: 999px;
  background: #e2ebed;
  overflow: hidden;
}

.ied-meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--meter-grad);
  transition: width 0.3s ease;
}

.ied-meter--mid span,
.ied-meter--low span {
  background: var(--meter-grad);
}

/* —— Stock item (ied-si) —— */
.ied-si {
  position: relative;
  width: 100%;
  min-width: 0;
}

.ied-si--expired::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 3px;
  border-radius: 14px 0 0 14px;
  background: #ef4444;
  pointer-events: none;
}

.ied[dir='rtl'] .ied-si--expired::before {
  border-radius: 0 14px 14px 0;
}

.ied-si__main {
  display: grid;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 74px;
  padding: 14px 18px;
  /* Combined width ≈ former qty + gap + supplier tracks */
  grid-template-columns: 40px minmax(300px, 2.25fr) 115px 100px 82px;
  grid-template-areas: 'id inventory price profit actions';
  column-gap: 14px;
}

.ied-si__main > * {
  min-width: 0;
}

.ied-si__id {
  grid-area: id;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #e8f6f7;
  border: 1px solid #d3eef0;
  color: #0f7884;
  font-size: 13px;
  font-weight: 700;
  line-height: 18px;
  direction: ltr;
}

.ied-si__inventory {
  grid-area: inventory;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: stretch;
  width: 100%;
  min-width: 0;
  gap: 10px;
  box-sizing: border-box;
  /* Clear air between the stock meter and purchase price */
  padding-inline-end: 28px;
  margin-inline-end: 8px;
}

.ied-si__inventory-top {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  column-gap: 16px;
  width: 100%;
  min-width: 0;
}

.ied-si__qty-line {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  min-width: 0;
}

.ied-si__qty-label {
  font-size: 11px;
  font-weight: 500;
  color: #64748b;
  line-height: 17px;
}

.ied-si__qty-value {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  direction: ltr;
  unicode-bidi: isolate;
}

.ied-si__qty-value strong {
  font-size: 19px;
  font-weight: 700;
  line-height: 23px;
  color: #123d45;
}

.ied-si__qty-slash {
  margin-inline: 3px;
  font-size: 12px;
  font-weight: 400;
  color: #94a3b8;
}

.ied-si__qty-base {
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
  line-height: 18px;
}

.ied-si__supplier-badge {
  position: relative;
  justify-self: end;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  min-height: 26px;
  padding: 4px 9px;
  border-radius: 7px;
  background: #eaf5f6;
  border: none;
  box-shadow: none;
  box-sizing: border-box;
  cursor: default;
  color: #116775;
}

.ied-si__supplier-badge .v-icon {
  flex-shrink: 0;
  color: #178997;
}

.ied-si__supplier-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: #116775;
  line-height: 17px;
}

.ied-si__meter {
  width: 100%;
  max-width: none;
  height: 5px;
  border-radius: 999px;
  background: #e1eef0;
  overflow: hidden;
  flex-shrink: 0;
}

.ied-si__meter-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #107d89 0%, #12a7b8 55%, #22d3e5 100%);
  max-width: 100%;
}

.ied[dir='rtl'] .ied-si__meter {
  direction: rtl;
}

.ied-si__price,
.ied-si__profit {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.ied-si__price {
  grid-area: price;
  align-items: flex-start;
  padding-inline-start: 12px;
}

.ied-si__profit {
  grid-area: profit;
  align-items: flex-start;
}

.ied-si__cap {
  font-size: 11px;
  font-weight: 500;
  color: #64748b;
  line-height: 16px;
  white-space: nowrap;
}

.ied-si__price-value {
  font-size: 16px;
  font-weight: 700;
  color: #153c45;
  line-height: 21px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  direction: ltr;
  unicode-bidi: isolate;
}

.ied-si__profit-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-radius: 7px;
  padding: 4px 7px;
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  direction: ltr;
  unicode-bidi: isolate;
  white-space: nowrap;
}

.ied-si__trend {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
}

.ied-si__profit-badge--up {
  background: #e9f8f0;
  color: #087a50;
}

.ied-si__profit-badge--down {
  background: #fef2f2;
  color: #b91c1c;
}

.ied-si__profit-badge--neutral {
  background: #f1f5f9;
  color: #475569;
}

.ied-si__actions {
  grid-area: actions;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.ied-si__btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 10px;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.ied-si__btn-icon {
  width: 16px;
  height: 16px;
}

.ied-si__btn:focus-visible {
  outline: 2px solid #0891b2;
  outline-offset: 2px;
}

.ied-si__btn--edit {
  background: #f0f8f9;
  border: 1px solid #deedf0;
  color: #0e7c88;
}

.ied-si__btn--edit:hover {
  background: #ddf3f5;
  border-color: #abdde2;
  color: #0b6670;
}

.ied-si__btn--delete {
  background: #fff7f7;
  border: 1px solid #fce3e3;
  color: #dc4848;
}

.ied-si__btn--delete:hover {
  background: #fee2e2;
  border-color: #fca5a5;
  color: #b91c1c;
}

.ied-si__tip {
  position: absolute;
  bottom: calc(100% + 0.35rem);
  inset-inline-start: 50%;
  transform: translateX(-50%);
  padding: 0.3rem 0.55rem;
  border-radius: 8px;
  background: #0f172a;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 20;
  box-shadow: 0 6px 16px rgba(15, 23, 42, 0.28);
  transition: opacity 0.15s ease, visibility 0.15s ease;
}

.ied[dir='rtl'] .ied-si__tip {
  transform: translateX(50%);
}

.ied-si__btn:hover .ied-si__tip,
.ied-si__btn:focus-visible .ied-si__tip,
.ied-si__meta-group:hover .ied-si__tip,
.ied-si__meta-group:focus-visible .ied-si__tip {
  opacity: 1;
  visibility: visible;
}

/* Independent date meta strip — not a timeline */
.ied-si__meta {
  display: grid;
  grid-template-columns: auto minmax(24px, 1fr) auto;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  min-height: 42px;
  padding: 8px 16px;
  background: #f7fafb;
  border-top: 1px solid #e8eff2;
  border-radius: 0 0 13px 13px;
}

.ied-si__meta-group {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  flex-wrap: wrap;
}

.ied-si__meta-group--reception {
  grid-column: 1;
  grid-row: 1;
  justify-self: start;
}

.ied-si__meta-spacer {
  grid-column: 2;
  grid-row: 1;
  min-width: 24px;
}

.ied-si__meta-group--expiry {
  grid-column: 3;
  grid-row: 1;
  justify-self: end;
}

.ied-si__tl-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  flex-shrink: 0;
}

.ied-si__meta-group--reception .ied-si__tl-icon {
  background: #e8f0ff;
  color: #2563eb;
}

.ied-si__tl-entry--ok .ied-si__tl-icon {
  background: #ddf5ee;
  color: #059669;
}

.ied-si__tl-entry--soon .ied-si__tl-icon {
  background: #fef0d5;
  color: #d97706;
}

.ied-si__tl-entry--expired .ied-si__tl-icon {
  background: #fee2e2;
  color: #dc2626;
}

.ied-si__tl-label {
  font-size: 11px;
  font-weight: 500;
  color: #526a76;
  line-height: 17px;
  white-space: nowrap;
}

.ied-si__tl-date {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  direction: ltr;
  unicode-bidi: isolate;
}

.ied-si__meta-group--reception .ied-si__tl-date {
  color: #1e3a5f;
}

.ied-si__tl-entry--ok .ied-si__tl-date {
  color: #116149;
  font-weight: 700;
}

.ied-si__tl-entry--soon .ied-si__tl-date {
  color: #a14f08;
  font-weight: 700;
}

.ied-si__tl-entry--expired .ied-si__tl-date {
  color: #b91c1c;
  font-weight: 700;
}

.ied-si__tl-dot {
  margin-inline: 4px;
  color: #94a3b8;
  font-size: 12px;
  line-height: 1;
}

.ied-si__tl-time {
  font-size: 11px;
  font-weight: 500;
  color: #64748b;
  line-height: 16px;
  white-space: nowrap;
}

.ied-si__tl-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-inline-start: 6px;
  border-radius: 6px;
  padding: 3px 7px;
  font-size: 11px;
  line-height: 15px;
  white-space: nowrap;
}

.ied-si__tl-badge--soon {
  background: #fff1d6;
  color: #92400e;
  border: 1px solid #fce2af;
  font-weight: 600;
}

.ied-si__tl-badge--expired {
  background: #fee2e2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  font-weight: 700;
}

@media (prefers-reduced-motion: reduce) {
  .ied-batch,
  .ied-si__btn,
  .ied-si__tip {
    transition: none;
  }
}

/* Laptop: 700–849px */
@container inventory (max-width: 849px) {
  .ied-si__main {
    min-height: 70px;
    padding: 12px 14px;
    grid-template-columns: 36px minmax(240px, 2.2fr) 100px 86px 78px;
    column-gap: 12px;
  }

  .ied-si__id {
    width: 36px;
    height: 36px;
    border-radius: 11px;
  }

  .ied-si__inventory {
    gap: 8px;
    padding-inline-end: 20px;
    margin-inline-end: 6px;
  }

  .ied-si__price {
    padding-inline-start: 10px;
  }

  .ied-si__inventory-top {
    column-gap: 12px;
  }

  .ied-si__qty-value strong {
    font-size: 17px;
  }

  .ied-si__supplier-badge {
    min-height: 24px;
    padding: 3px 8px;
  }

  .ied-si__meter {
    height: 4px;
  }

  .ied-si__price-value {
    font-size: 15px;
  }

  .ied-si__btn {
    width: 34px;
    height: 34px;
    border-radius: 9px;
  }

  .ied-si__meta {
    min-height: 40px;
    padding: 7px 12px;
  }

  .ied-si__tl-date {
    font-size: 12px;
  }
}

/* Narrow: < 700px */
@container inventory (max-width: 699px) {
  .ied-si__main {
    grid-template-columns: 36px minmax(0, 1fr) 78px;
    grid-template-areas:
      'id inventory actions'
      'price price profit';
    column-gap: 12px;
    row-gap: 12px;
  }

  .ied-si__inventory {
    padding-inline-end: 0;
    margin-inline-end: 0;
  }

  .ied-si__price {
    padding-inline-start: 0;
  }

  .ied-si__inventory-top {
    column-gap: 12px;
  }

  .ied-si__supplier-badge {
    padding: 3px 7px;
  }

  .ied-si__meta {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 8px;
  }

  .ied-si__meta-group--reception,
  .ied-si__meta-group--expiry,
  .ied-si__meta-spacer {
    grid-column: 1;
    justify-self: start;
  }

  .ied-si__meta-spacer {
    display: none;
  }

  .ied-si__meta-group--reception {
    grid-row: 1;
  }

  .ied-si__meta-group--expiry {
    grid-row: 2;
  }

  .ied-si__meta-group {
    gap: 4px;
  }
}

/* Very narrow — stack qty above supplier inside inventory group */
@container inventory (max-width: 520px) {
  .ied-si__inventory-top {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 6px;
  }

  .ied-si__supplier-badge {
    justify-self: start;
  }
}

@container inventory (max-width: 420px) {
  .ied-si__main {
    grid-template-columns: 36px minmax(0, 1fr);
    grid-template-areas:
      'id inventory'
      'price profit'
      'actions actions';
  }

  .ied-si__actions {
    justify-content: flex-start;
  }

  .ied-si__profit-badge .ied-si__trend {
    display: none;
  }
}

.ied-batch__edit {
  padding-top: 0.65rem;
}

.ied-icon-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: #ffffff;
  color: var(--muted);
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}

.ied-icon-btn:hover,
.ied-batch.is-editing .ied-icon-btn {
  color: var(--teal);
  border-color: rgba(25, 119, 131, 0.35);
  background: var(--teal-wash);
}

.ied-icon-btn--danger:hover {
  color: #b43333;
  border-color: #efd6d6;
  background: #faf0f0;
}

.ied-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 1.2rem 1rem;
  border-radius: 12px;
  border: 1px dashed #cfe0e4;
  background: var(--soft);
  text-align: center;
}

.ied-empty__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--teal-wash);
  color: var(--teal);
}

.ied-empty strong {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--muted);
}

.ied-skel-list {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.ied-skel-row {
  display: block;
  height: 52px;
  border-radius: 12px;
  background: linear-gradient(90deg, #eef3f4 25%, #e4ecee 37%, #eef3f4 63%);
  background-size: 400% 100%;
  animation: ied-shimmer 1.3s ease infinite;
}

/* ── Footer buttons ── */
.ied-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  height: 40px;
  padding: 0 1rem;
  border: 0;
  border-radius: 11px;
  font-size: 0.84rem;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
}

.ied-btn--ghost {
  color: #334155;
  border: 1.5px solid transparent;
  background:
    linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #d5e3e6, #e4edef) border-box;
}

.ied-btn--ghost:hover {
  color: var(--pos-danger, #c42f2f);
  border: 1.5px solid transparent;
  background:
    linear-gradient(var(--pos-danger-tint, #fde9e9), var(--pos-danger-tint, #fde9e9)) padding-box,
    var(--pos-danger-grad, linear-gradient(135deg, #c42f2f, #f07171)) border-box;
  box-shadow: none;
}

.ied-btn--primary {
  min-width: 8.25rem;
  color: #ffffff;
  background: var(--brand-grad);
  box-shadow: 0 6px 16px rgba(25, 119, 131, 0.24);
}

.ied-btn--primary:hover {
  box-shadow: 0 10px 22px rgba(25, 119, 131, 0.3);
}

/* ── Image preview ── */
.image-preview-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 50vh;
  padding: 2rem;
}

.image-preview-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  background: rgba(255, 255, 255, 0.9);
  border: none;
  border-radius: 50%;
  color: #334155;
  cursor: pointer;
  z-index: 10;
}

.image-preview-full {
  max-width: 100%;
  max-height: 90vh;
  border-radius: 0.5rem;
  overflow: hidden;
}

@keyframes ied-shimmer {
  from { background-position: 100% 50%; }
  to { background-position: 0 50%; }
}

@keyframes ied-pulse {
  0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.45); }
  100% { box-shadow: 0 0 0 7px rgba(16, 185, 129, 0); }
}

@media (prefers-reduced-motion: reduce) {
  .ied-skel-row,
  .ied-pulse {
    animation: none;
  }
}

/* 24″+ desktops: a bit wider/taller, still landscape */
@media (min-width: 1600px) {
  .ied {
    max-height: min(calc(100vh - 48px), 48rem);
  }

  .ied-main {
    max-height: min(calc(100vh - 48px), 48rem);
  }
}

@media (max-width: 980px) {
  .ied {
    --rail-w: 100%;
    grid-template-columns: 1fr;
    align-items: stretch;
    height: fit-content;
    max-height: min(calc(100vh - 32px), 58rem);
    background-image: none;
    background-color: #ffffff;
  }

  .ied-rail {
    align-self: stretch;
    background:
      radial-gradient(circle at 12% 0%, rgba(50, 216, 238, 0.12), transparent 42%),
      linear-gradient(180deg, #f2fafb 0%, #eef5f7 100%);
  }

  .ied-main {
    max-height: none;
  }

  .ied-btn {
    height: 38px;
    padding: 0 0.95rem;
    font-size: 0.82rem;
    border-radius: 10px;
  }

  .ied-btn--primary {
    min-width: 7.5rem;
  }

  .ied-foot {
    padding: 0.7rem 1rem 0.8rem;
    gap: 0.45rem;
  }

  .ied-rail {
    border-inline-end: 0;
    border-bottom: 1px solid var(--line);
    display: grid;
    grid-template-columns: 8.5rem minmax(0, 1fr);
    grid-template-areas:
      'eye eye'
      'shot preview'
      'stock stock';
    gap: 0.75rem 0.9rem;
    padding: 0.9rem 1rem;
  }

  .ied-rail__eyebrow { grid-area: eye; }
  .ied-shot {
    grid-area: shot;
    aspect-ratio: 1 / 1;
    width: 8.5rem;
  }
  .ied-preview { grid-area: preview; }
  .ied-rail__stock { grid-area: stock; margin-top: 0; }

  .ied-identity {
    flex-direction: column;
    align-items: stretch;
  }

  .ied-names,
  .ied-category {
    flex: none;
    min-width: 0;
  }

  .ied-names {
    grid-template-columns: 1fr;
  }

  .ied-price {
    flex-direction: column;
  }

  .ied-profit {
    flex: none;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .ied-tray__nums,
  .ied-tray__nums--add,
  .ied-tray__nums--edit {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ied-tray__actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
  }

  .ied-tray__meta {
    grid-template-columns: 1fr;
  }

  .ied-soft-btn span {
    display: none;
  }
}

@media (max-width: 560px) {
  .ied-rail {
    grid-template-columns: 1fr;
    grid-template-areas:
      'eye'
      'shot'
      'preview'
      'stock';
  }

  .ied-shot {
    width: 100%;
    max-width: 12rem;
    justify-self: center;
  }

  .ied-tray__nums,
  .ied-tray__nums--add,
  .ied-tray__nums--edit {
    grid-template-columns: minmax(0, 1fr);
  }

  .ied-btn {
    height: 36px;
    padding: 0 0.8rem;
    font-size: 0.78rem;
    flex: 0 1 auto;
    min-width: 0;
  }

  .ied-btn--primary {
    min-width: 6.5rem;
  }

  .ied-foot {
    padding: 0.55rem 0.85rem 0.7rem;
  }
}
</style>

<style>
.ied-overlay.v-overlay__content,
.v-overlay__content.ied-overlay {
  background: transparent !important;
  box-shadow: none !important;
  padding: 0 !important;
  overflow: hidden !important;
}

.v-overlay__content.item-editor-dialog-responsive {
  width: min(96vw, 72rem) !important;
  max-width: 72rem !important;
  height: auto !important;
  max-height: min(calc(100vh - 48px), 44rem) !important;
  display: flex !important;
  flex-direction: column !important;
}

.v-overlay__content.item-editor-dialog-responsive > .ied-form {
  display: block;
  flex: 0 1 auto;
  min-height: 0;
  height: fit-content;
  max-height: min(calc(100vh - 48px), 44rem);
}

.v-overlay__content.item-editor-dialog-responsive .ied {
  flex: none;
  min-height: 0;
}

@media (min-width: 1600px) {
  .v-overlay__content.item-editor-dialog-responsive {
    width: min(96vw, 78rem) !important;
    max-width: 78rem !important;
    max-height: min(calc(100vh - 48px), 48rem) !important;
  }

  .v-overlay__content.item-editor-dialog-responsive > .ied-form {
    max-height: min(calc(100vh - 48px), 48rem);
  }
}

.image-preview-modal {
  background: rgba(0, 0, 0, 0.9) !important;
}

.cropper-dialog-content {
  border-radius: 15px !important;
  overflow: hidden;
}
</style>
