// ============================================
// GITHUB API ADMIN PANEL
// ============================================

// Global state (no persistent token storage for security)
let githubToken = null;
let repoOwner = null;
let repoName = null;
let productsData = null;
let currentSHA = null;
let allProducts = [];
let filteredProducts = [];

const PRODUCTS_FILE_PATH = 'productos.json';

// ============================================
// AUTHENTICATION
// ============================================
async function authenticate() {
    const token = document.getElementById('github-token').value.trim();
    const owner = document.getElementById('repo-owner').value.trim();
    const repo = document.getElementById('repo-name').value.trim();
    
    if (!token || !owner || !repo) {
        showAlert('Por favor completa todos los campos', 'error');
        return;
    }
    
    // Store credentials (only in memory, not localStorage for security)
    githubToken = token;
    repoOwner = owner;
    repoName = repo;
    
    // Try to load products to verify credentials
    try {
        showLoading(true);
        await loadProductsFromGitHub();
        
        // Success - show admin panel
        document.getElementById('auth-section').classList.add('hidden');
        document.getElementById('admin-panel').classList.remove('hidden');
        
        renderProducts();
        updateStats();
        showAlert('Autenticación exitosa', 'success');
    } catch (error) {
        console.error('Authentication error:', error);
        showAlert('Error de autenticación. Verifica tus credenciales y permisos.', 'error');
        
        // Clear credentials on failure
        githubToken = null;
        repoOwner = null;
        repoName = null;
    } finally {
        showLoading(false);
    }
}

function logout() {
    // Clear all credentials
    githubToken = null;
    repoOwner = null;
    repoName = null;
    productsData = null;
    currentSHA = null;
    allProducts = [];
    filteredProducts = [];
    
    // Clear form
    document.getElementById('github-token').value = '';
    document.getElementById('repo-owner').value = '';
    document.getElementById('repo-name').value = '';
    
    // Show auth section
    document.getElementById('auth-section').classList.remove('hidden');
    document.getElementById('admin-panel').classList.add('hidden');
    
    showAlert('Sesión cerrada correctamente', 'info');
}

// ============================================
// GITHUB API - LOAD PRODUCTS
// ============================================
async function loadProductsFromGitHub() {
    const url = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${PRODUCTS_FILE_PATH}`;
    
    const response = await fetch(url, {
        headers: {
            'Authorization': `token ${githubToken}`,
            'Accept': 'application/vnd.github.v3+json'
        }
    });
    
    if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Store SHA for future updates
    currentSHA = data.sha;
    
    // Decode Base64 content
    const content = atob(data.content);
    productsData = JSON.parse(content);
    allProducts = productsData.productos;
    filteredProducts = [...allProducts];
    
    console.log(`✅ Loaded ${allProducts.length} products from GitHub`);
}

// ============================================
// GITHUB API - SAVE PRODUCTS
// ============================================
async function saveProductsToGitHub() {
    if (!currentSHA) {
        throw new Error('No SHA available - cannot update file');
    }
    
    const url = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${PRODUCTS_FILE_PATH}`;
    
    // Encode content to Base64
    const content = btoa(JSON.stringify(productsData, null, 2));
    
    const body = {
        message: 'Update product prices via admin panel',
        content: content,
        sha: currentSHA
    };
    
    const response = await fetch(url, {
        method: 'PUT',
        headers: {
            'Authorization': `token ${githubToken}`,
            'Accept': 'application/vnd.github.v3+json',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`GitHub API error: ${response.status} - ${errorData.message}`);
    }
    
    const data = await response.json();
    
    // Update SHA for next save
    currentSHA = data.content.sha;
    
    console.log('✅ Products saved successfully to GitHub');
}

// ============================================
// PRODUCT MANAGEMENT
// ============================================
function filterProducts() {
    const searchTerm = document.getElementById('search-products').value.toLowerCase().trim();
    
    if (searchTerm === '') {
        filteredProducts = [...allProducts];
    } else {
        filteredProducts = allProducts.filter(product =>
            product.nombre.toLowerCase().includes(searchTerm) ||
            product.descripcion.toLowerCase().includes(searchTerm) ||
            product.id.toString().includes(searchTerm)
        );
    }
    
    renderProducts();
}

function renderProducts() {
    const container = document.getElementById('products-container');
    
    if (filteredProducts.length === 0) {
        container.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle"></i>
                <div>No se encontraron productos con ese criterio de búsqueda.</div>
            </div>
        `;
        return;
    }
    
    const tableHTML = `
        <table class="products-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Nombre</th>
                    <th>Categoría</th>
                    <th>Precio Actual</th>
                    <th>Nuevo Precio</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${filteredProducts.map(product => `
                    <tr data-product-id="${product.id}">
                        <td>${product.id}</td>
                        <td class="product-name">${product.nombre}</td>
                        <td>${getCategoryName(product.categoria)}</td>
                        <td class="product-price">$ ${formatPrice(product.precio)}</td>
                        <td>
                            <input type="number" 
                                   class="edit-input" 
                                   id="price-${product.id}"
                                   value="${product.precio}"
                                   min="0"
                                   step="100">
                        </td>
                        <td>
                            <button class="btn btn-success" 
                                    onclick="updateProductPrice(${product.id})">
                                <i class="fas fa-save"></i>
                                Guardar
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    
    container.innerHTML = tableHTML;
}

async function updateProductPrice(productId) {
    const newPrice = parseFloat(document.getElementById(`price-${productId}`).value);
    
    if (isNaN(newPrice) || newPrice < 0) {
        showAlert('Por favor ingresa un precio válido', 'error');
        return;
    }
    
    try {
        showLoading(true);
        
        // Find and update product in local data
        const productIndex = productsData.productos.findIndex(p => p.id === productId);
        
        if (productIndex === -1) {
            throw new Error('Producto no encontrado');
        }
        
        const oldPrice = productsData.productos[productIndex].precio;
        productsData.productos[productIndex].precio = newPrice;
        
        // Update in allProducts array too
        const allProductsIndex = allProducts.findIndex(p => p.id === productId);
        if (allProductsIndex !== -1) {
            allProducts[allProductsIndex].precio = newPrice;
        }
        
        // Save to GitHub
        await saveProductsToGitHub();
        
        // Update display
        renderProducts();
        updateStats();
        
        const productName = productsData.productos[productIndex].nombre;
        showAlert(
            `Precio actualizado: ${productName} - De $${formatPrice(oldPrice)} a $${formatPrice(newPrice)}`,
            'success'
        );
        
    } catch (error) {
        console.error('Error updating price:', error);
        showAlert(`Error al actualizar el precio: ${error.message}`, 'error');
    } finally {
        showLoading(false);
    }
}

// ============================================
// STATISTICS
// ============================================
function updateStats() {
    const totalProducts = allProducts.length;
    const avgPrice = Math.round(
        allProducts.reduce((sum, p) => sum + p.precio, 0) / totalProducts
    );
    const productsWithOffer = allProducts.filter(p => p.oferta).length;
    
    const statsHTML = `
        <div class="stat-card">
            <div class="stat-number">${totalProducts}</div>
            <div class="stat-label">Total Productos</div>
        </div>
        <div class="stat-card">
            <div class="stat-number">$ ${formatPrice(avgPrice)}</div>
            <div class="stat-label">Precio Promedio</div>
        </div>
        <div class="stat-card">
            <div class="stat-number">${productsWithOffer}</div>
            <div class="stat-label">En Oferta</div>
        </div>
    `;
    
    document.getElementById('stats').innerHTML = statsHTML;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================
function formatPrice(price) {
    return price.toLocaleString('es-AR');
}

function getCategoryName(category) {
    const categories = {
        'todos': 'Todos',
        'rejillas-panos': 'Rejillas y paños',
        'trapos-piso': 'Trapos de piso',
        'escobas-cepillos': 'Escobas y cepillos',
        'secadores-sopapas': 'Secadores y sopapas',
        'esponjas': 'Esponjas',
        'bolsas': 'Bolsas',
        'cabos': 'Cabos',
        'descartables': 'Descartables',
        'plumeros': 'Plumeros',
        'palas': 'Palas',
        'varios': 'Varios'
    };
    return categories[category] || category;
}

function showAlert(message, type) {
    const container = document.getElementById('alert-container');
    const iconMap = {
        'info': 'fa-info-circle',
        'success': 'fa-check-circle',
        'error': 'fa-times-circle',
        'warning': 'fa-exclamation-triangle'
    };
    
    const alert = `
        <div class="alert alert-${type}">
            <i class="fas ${iconMap[type]}"></i>
            <div>${message}</div>
        </div>
    `;
    
    container.innerHTML = alert;
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        container.innerHTML = '';
    }, 5000);
}

function showLoading(show) {
    const loadingEl = document.getElementById('loading');
    if (show) {
        loadingEl.classList.remove('hidden');
    } else {
        loadingEl.classList.add('hidden');
    }
}

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', (e) => {
    // Enter key in auth form
    if (e.key === 'Enter' && !document.getElementById('auth-section').classList.contains('hidden')) {
        authenticate();
    }
});

// ============================================
// INITIALIZATION
// ============================================
console.log('🔐 Admin Panel Loaded');
console.log('⚠️  Remember: Never share your GitHub Personal Access Token');
