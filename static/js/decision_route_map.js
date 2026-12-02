// ==========================================================================================
// decision_route_map.js
// ==========================================================================================
// AI判断航路マップ画面用JavaScript。
// AI判断航路マップAPIを呼び出し、判断ログ同士のつながりをMAP風に表示する。
// ==========================================================================================

const generateRouteMapButton = document.getElementById("generate-route-map-button");
const routeMapMessage = document.getElementById("route-map-message");
const routeMapContainer = document.getElementById("route-map-container");
const routeMapList = document.getElementById("route-map-list");
const routeMapLoading = document.getElementById("route-map-loading");
const routeMapTrendSummary = document.getElementById("route-map-trend-summary");
const routeMapThemeList = document.getElementById("route-map-theme-list");
const routeMapHesitationList = document.getElementById("route-map-hesitation-list");
const routeMapValueList = document.getElementById("route-map-value-list");
const routeMapNextFocusList = document.getElementById("route-map-next-focus-list");

const mapNodeDetailModal = document.getElementById("map-node-detail-modal");
const mapNodeDetailBackdrop = document.getElementById("map-node-detail-backdrop");
const mapNodeDetailClose = document.getElementById("map-node-detail-close");

const mapNodeDetailType = document.getElementById("map-node-detail-type");
const mapNodeDetailId = document.getElementById("map-node-detail-id");
const mapNodeDetailTheme = document.getElementById("map-node-detail-theme");
const mapNodeDetailTitle = document.getElementById("map-node-detail-title");
const mapNodeDetailSummary = document.getElementById("map-node-detail-summary");

const modalDecisionContent = document.getElementById("modal-decision-content");
const modalDecisionReason = document.getElementById("modal-decision-reason");
const modalHesitationText = document.getElementById("modal-hesitation-text");
const modalNextActionText = document.getElementById("modal-next-action-text");
const modalSatisfactionLevel = document.getElementById("modal-satisfaction-level");

let routeMapNodeStore = new Map();

if (generateRouteMapButton) {
    generateRouteMapButton.addEventListener("click", async () => {
        try {
            generateRouteMapButton.disabled = true;
            routeMapMessage.textContent = "AIが判断航路を生成しています...";
            routeMapContainer.innerHTML = "";

            showRouteMapLoading();

            if (routeMapList) {
                routeMapList.innerHTML = "";
            }

            resetTrendDashboard();

            const response = await fetch("/api/ai/decision-route-map", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "AI判断航路マップの生成に失敗しました。");
            }

            renderRouteMap(data);
            renderRouteList(data);
            renderTrendDashboard(data);
            routeMapMessage.textContent = `判断地点 ${data.nodes?.length || 0} 件、航路 ${data.edges?.length || 0} 件を生成しました。`;

        } catch (error) {
            console.error("AI判断航路マップ生成エラー:", error);

            routeMapMessage.textContent = error.message;

            routeMapContainer.innerHTML = `
                <p class="route-map-empty-message">
                    AI判断航路マップを生成できませんでした。
                </p>
            `;

            if (routeMapList) {
                routeMapList.innerHTML = `
                    <p class="route-map-list-empty">
                        生成に失敗しました。
                    </p>
                `;
            }

        } finally {
            hideRouteMapLoading();
            generateRouteMapButton.disabled = false;
        }
    });
}


// ==========================================================================================
// MAP風に判断航路を表示する
// ==========================================================================================
function renderRouteMap(routeMapData) {
    const nodes = routeMapData.nodes || [];
    const edges = routeMapData.edges || [];

    if (nodes.length === 0) {
        routeMapContainer.innerHTML = `
            <p class="route-map-empty-message">
                表示できる判断ログがありません。
            </p>
        `;
        return;
    }

    const nodePositions = createNodePositions(nodes);

    let html = `
        <div class="map-grid-layer"></div>
        <svg class="route-map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
            ${createEdgeLinesHtml(edges, nodePositions)}
        </svg>
    `;

    nodes.forEach((node, index) => {
        const position = nodePositions.get(Number(node.id));
        const typeClass = node.type || "normal";
        const typeLabel = getTypeLabel(node.type);

        routeMapNodeStore.set(String(node.id), node);

        html += `
            <article
                class="map-node map-node-${escapeHtml(typeClass)}"
                data-node-id="${escapeHtml(String(node.id))}"
                role="button"
                tabindex="0"
                aria-label="${escapeHtml(node.title || "判断詳細を開く")}"
                style="left: ${position.x}%; top: ${position.y}%;"
            >
                <div class="map-pin">
                    <span>${index + 1}</span>
                </div>

                <div class="map-node-circle">
                    <div class="map-node-header">
                        <span class="map-node-type">${escapeHtml(typeLabel)}</span>
                        <span class="map-node-id">LOG-${escapeHtml(String(node.id))}</span>
                    </div>

                    ${node.theme ? `<span class="map-node-theme">${escapeHtml(node.theme)}</span>` : ""}

                    <h3>${escapeHtml(node.title || "無題の判断")}</h3>

                    <p>${escapeHtml(node.summary || "")}</p>

                    <span class="map-node-click-hint">クリックで詳細</span>
                </div>
            </article>
        `;
    });

    routeMapContainer.innerHTML = html;
    setupMapNodeModalEvents();
}


// ==========================================================================================
// 左側のリスト表示
// ==========================================================================================
function renderRouteList(routeMapData) {
    if (!routeMapList) {
        return;
    }

    const nodes = routeMapData.nodes || [];

    if (nodes.length === 0) {
        routeMapList.innerHTML = `
            <p class="route-map-list-empty">
                表示できる判断ログがありません。
            </p>
        `;
        return;
    }

    const listHtml = nodes.map((node, index) => {
        return `
            <button type="button" class="route-map-list-item" data-node-id="${escapeHtml(String(node.id))}">
                <span class="route-map-list-number">${index + 1}</span>

                <div>
                    <p>${escapeHtml(getTypeLabel(node.type))}</p>
                    <h4>${escapeHtml(node.title || "無題の判断")}</h4>
                </div>
            </button>
        `;
    }).join("");

    routeMapList.innerHTML = listHtml;

    setupRouteListClickEvents();
}

// ==========================================================================================
// 左リストクリック時に、右側の地図ノードを強調する
// ==========================================================================================
function setupRouteListClickEvents() {
    const listItems = document.querySelectorAll(".route-map-list-item");

    listItems.forEach((item) => {
        item.addEventListener("click", () => {
            const nodeId = item.dataset.nodeId;

            activateMapNode(nodeId);
            activateListItem(nodeId);
        });
    });
}


// ==========================================================================================
// 右側の地図ノードを強調表示する
// ==========================================================================================
function activateMapNode(nodeId) {
    const mapNodes = document.querySelectorAll(".map-node");

    mapNodes.forEach((node) => {
        node.classList.remove("is-active");
    });

    const targetNode = document.querySelector(`.map-node[data-node-id="${nodeId}"]`);

    if (!targetNode) {
        return;
    }

    targetNode.classList.add("is-active");

    // 地図エリア内で対象ノードが見える位置へ軽くスクロールする
    targetNode.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center"
    });
}


// ==========================================================================================
// 左リスト側も選択状態にする
// ==========================================================================================
function activateListItem(nodeId) {
    const listItems = document.querySelectorAll(".route-map-list-item");

    listItems.forEach((item) => {
        item.classList.remove("is-active");
    });

    const targetItem = document.querySelector(`.route-map-list-item[data-node-id="${nodeId}"]`);

    if (!targetItem) {
        return;
    }

    targetItem.classList.add("is-active");
}
// ==========================================================================================
// ノード配置を作成する
// Google Map風に見えるよう、斜めに蛇行する航路として配置する。
// ==========================================================================================
function createNodePositions(nodes) {
    const positions = new Map();

    const basePositions = [
        { x: 16, y: 68 },
        { x: 34, y: 48 },
        { x: 53, y: 70 },
        { x: 66, y: 35 },
        { x: 87, y: 50 },
        { x: 72, y: 76 },
        { x: 48, y: 78 },
        { x: 25, y: 32 },
        { x: 55, y: 24 },
        { x: 86, y: 25 }
    ];

    nodes.forEach((node, index) => {
        const base = basePositions[index % basePositions.length];

        positions.set(Number(node.id), {
            x: base.x,
            y: base.y
        });
    });

    return positions;
}


// ==========================================================================================
// SVGでノード間の航路線を作成する
// ==========================================================================================
function createEdgeLinesHtml(edges, nodePositions) {
    if (!Array.isArray(edges) || edges.length === 0) {
        return "";
    }

    return edges.map((edge) => {
        const fromPosition = nodePositions.get(Number(edge.from));
        const toPosition = nodePositions.get(Number(edge.to));

        if (!fromPosition || !toPosition) {
            return "";
        }

        const controlX = (fromPosition.x + toPosition.x) / 2;
        const controlY = Math.min(fromPosition.y, toPosition.y) - 20;

        return `
            <path
                class="route-map-path"
                d="M ${fromPosition.x} ${fromPosition.y}
                   Q ${controlX} ${controlY}
                   ${toPosition.x} ${toPosition.y}"
            />
        `;
    }).join("");
}


// ==========================================================================================
// AI分類を画面表示用ラベルに変換
// ==========================================================================================
function getTypeLabel(type) {
    const labels = {
        normal: "通過点",
        hesitation: "分岐点",
        next_action: "次の航路",
        low_satisfaction: "再検討地点",
        risk: "警戒地点"
    };

    return labels[type] || "通過点";
}


// ==========================================================================================
// HTMLエスケープ
// ==========================================================================================
function escapeHtml(value) {
    if (value === null || value === undefined) {
        return "";
    }

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

// ==========================================================================================
// AI生成中ロード画面を表示する
// ==========================================================================================
function showRouteMapLoading() {
    if (!routeMapLoading) {
        return;
    }

    routeMapLoading.hidden = false;
    routeMapLoading.classList.add("is-active");
}


// ==========================================================================================
// AI生成中ロード画面を非表示にする
// ==========================================================================================
function hideRouteMapLoading() {
    if (!routeMapLoading) {
        return;
    }

    routeMapLoading.classList.remove("is-active");

    setTimeout(() => {
        routeMapLoading.hidden = true;
    }, 250);
}

// ==========================================================================================
// 判断傾向ダッシュボードを表示する
// ==========================================================================================
function renderTrendDashboard(routeMapData) {
    if (routeMapTrendSummary) {
        routeMapTrendSummary.textContent =
            routeMapData.overall_summary || "判断傾向を取得できませんでした。";
    }

    renderTrendThemeList(routeMapThemeList, routeMapData.main_themes);
    renderTrendTextList(routeMapHesitationList, routeMapData.common_hesitations);
    renderTrendChipList(routeMapValueList, routeMapData.decision_values);
    renderTrendTextList(routeMapNextFocusList, routeMapData.next_focus);
}


// ==========================================================================================
// テーマ一覧を表示する
// ==========================================================================================
function renderTrendThemeList(targetElement, themes) {
    if (!targetElement) {
        return;
    }

    targetElement.innerHTML = "";

    const safeThemes = Array.isArray(themes) && themes.length > 0
        ? themes
        : [];

    if (safeThemes.length === 0) {
        targetElement.innerHTML = `<span class="trend-empty-text">分析結果がありません。</span>`;
        return;
    }

    safeThemes.forEach(item => {
        const themeName = typeof item === "string"
            ? item
            : item.theme;

        const chip = document.createElement("span");
        chip.className = "trend-chip";
        chip.textContent = themeName || "未分類";

        targetElement.appendChild(chip);
    });
}


// ==========================================================================================
// 価値観などのチップ一覧を表示する
// ==========================================================================================
function renderTrendChipList(targetElement, items) {
    if (!targetElement) {
        return;
    }

    targetElement.innerHTML = "";

    const safeItems = Array.isArray(items) && items.length > 0
        ? items
        : [];

    if (safeItems.length === 0) {
        targetElement.innerHTML = `<span class="trend-empty-text">分析結果がありません。</span>`;
        return;
    }

    safeItems.forEach(item => {
        const chip = document.createElement("span");
        chip.className = "trend-chip";
        chip.textContent = item;

        targetElement.appendChild(chip);
    });
}


// ==========================================================================================
// 文章リストを表示する
// ==========================================================================================
function renderTrendTextList(targetElement, items) {
    if (!targetElement) {
        return;
    }

    targetElement.innerHTML = "";

    const safeItems = Array.isArray(items) && items.length > 0
        ? items
        : [];

    if (safeItems.length === 0) {
        targetElement.innerHTML = `<li>分析結果がありません。</li>`;
        return;
    }

    safeItems.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        targetElement.appendChild(li);
    });
}


// ==========================================================================================
// 判断傾向ダッシュボードを初期状態に戻す
// ==========================================================================================
function resetTrendDashboard() {
    if (routeMapTrendSummary) {
        routeMapTrendSummary.textContent =
            "AIで航路を生成すると、判断ログ全体の傾向が表示されます。";
    }

    if (routeMapThemeList) {
        routeMapThemeList.innerHTML = `<span class="trend-empty-text">未生成</span>`;
    }

    if (routeMapHesitationList) {
        routeMapHesitationList.innerHTML = `<li>未生成</li>`;
    }

    if (routeMapValueList) {
        routeMapValueList.innerHTML = `<span class="trend-empty-text">未生成</span>`;
    }

    if (routeMapNextFocusList) {
        routeMapNextFocusList.innerHTML = `<li>未生成</li>`;
    }
}

// ==========================================================================================
// 判断ノードクリック時の中央ポップアップ表示
// ==========================================================================================
function setupMapNodeModalEvents() {
    const mapNodes = document.querySelectorAll(".map-node");

    mapNodes.forEach((nodeElement) => {
        nodeElement.addEventListener("click", () => {
            const nodeId = nodeElement.dataset.nodeId;
            const nodeData = routeMapNodeStore.get(String(nodeId));

            if (!nodeData) {
                return;
            }

            openMapNodeDetailModal(nodeData);
        });

        nodeElement.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();

                const nodeId = nodeElement.dataset.nodeId;
                const nodeData = routeMapNodeStore.get(String(nodeId));

                if (!nodeData) {
                    return;
                }

                openMapNodeDetailModal(nodeData);
            }
        });
    });
}


function openMapNodeDetailModal(nodeData) {
    if (!mapNodeDetailModal) {
        return;
    }

    const detail = nodeData.detail || {};
    const typeLabel = getTypeLabel(nodeData.type);

    mapNodeDetailType.textContent = typeLabel;
    mapNodeDetailId.textContent = `LOG-${nodeData.id}`;
    mapNodeDetailTheme.textContent = nodeData.theme || "未分類";
    mapNodeDetailTitle.textContent = nodeData.title || "無題の判断";
    mapNodeDetailSummary.textContent = nodeData.summary || "概要はありません。";

    modalDecisionContent.textContent = displayModalValue(
        detail.decision_content || nodeData.summary
    );

    modalDecisionReason.textContent = displayModalValue(
        detail.decision_reason
    );

    modalHesitationText.textContent = displayModalValue(
        detail.hesitation_text
    );

    modalNextActionText.textContent = displayModalValue(
        detail.next_action_text
    );

    modalSatisfactionLevel.textContent = createSatisfactionStars(detail.satisfaction_level);
    
    mapNodeDetailModal.hidden = false;

    requestAnimationFrame(() => {
        mapNodeDetailModal.classList.add("is-open");
    });
}


function closeMapNodeDetailModal() {
    if (!mapNodeDetailModal) {
        return;
    }

    mapNodeDetailModal.classList.remove("is-open");

    setTimeout(() => {
        mapNodeDetailModal.hidden = true;
    }, 220);
}


function displayModalValue(value) {
    if (value === null || value === undefined || String(value).trim() === "") {
        return "未入力";
    }

    return String(value).trim();
}

if (mapNodeDetailClose) {
    mapNodeDetailClose.addEventListener("click", () => {
        closeMapNodeDetailModal();
    });
}

if (mapNodeDetailBackdrop) {
    mapNodeDetailBackdrop.addEventListener("click", () => {
        closeMapNodeDetailModal();
    });
}

function createSatisfactionStars(level) {
    const numberLevel = Number(level);

    if (!numberLevel || numberLevel < 1 || numberLevel > 5) {
        return "未設定";
    }

    return "★".repeat(numberLevel) + "☆".repeat(5 - numberLevel);
}

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeMapNodeDetailModal();
    }
});