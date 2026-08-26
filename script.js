// ============================================
// GLOBAL STATE
// ============================================
let allProducts = [];
let filteredProducts = [];
let currentCategory = 'todos';
let currentView = 'list';
let currentPage = 1;
const productsPerPage = 8;

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    try {
        await loadProducts();
        setupEventListeners();
        setupMobileCategories();
        renderProducts();
        renderPagination();
    } catch (error) {
        console.error('Error initializing app:', error);
        showError('Error al cargar los productos. Por favor, recarga la página.');
    }
}

// ============================================
// LOAD PRODUCTS FROM JSON
// ============================================
async function loadProducts() {
    try {
        // Cache-busting: add timestamp to force fresh data
        const timestamp = new Date().getTime();
        const response = await fetch(`productos.json?v=${timestamp}`);
        
        if (!response.ok) {
            throw new Error('Network response was not ok');
        }
        
        const data = await response.json();
        allProducts = data.productos;
        filteredProducts = [...allProducts];
        
        console.log(`✅ Loaded ${allProducts.length} products successfully`);
    } catch (error) {
        console.error('Error loading products:', error);
        throw error;
    }
}

// ============================================
// EVENT LISTENERS SETUP
// ============================================
function setupEventListeners() {
    // Hamburger menu toggle
    const hamburger = document.querySelector('.hamburger');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileOverlay = document.getElementById('mobile-overlay');
    
    hamburger.addEventListener('click', () => toggleMobileMenu());
    mobileOverlay.addEventListener('click', () => closeMobileMenu());
    
    // Category buttons (sidebar)
    const categoryButtons = document.querySelectorAll('.category-btn');
    categoryButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const category = btn.dataset.category;
            filterByCategory(category);
            updateActiveCategoryButton(btn);
        });
    });
    
    // View toggle buttons
    const viewButtons = document.querySelectorAll('.view-btn');
    viewButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            changeView(view);
            updateActiveViewButton(btn);
        });
    });
    
    // Search input
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', debounce(handleSearch, 300));
    
    // Contact form
    const contactForm = document.getElementById('contact-form');
    contactForm.addEventListener('submit', handleContactSubmit);
    
    // Close mobile menu when clicking on navigation links
    const mobileNavLinks = document.querySelectorAll('.mobile-nav-links a, .mobile-categories button');
    mobileNavLinks.forEach(link => {
        link.addEventListener('click', () => closeMobileMenu());
    });
}

// ============================================
// MOBILE MENU
// ============================================
function toggleMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileOverlay = document.getElementById('mobile-overlay');
    const body = document.body;
    
    const isOpen = hamburger.classList.toggle('active');
    mobileMenu.classList.toggle('active');
    mobileOverlay.classList.toggle('active');
    body.classList.toggle('menu-open');
    
    // Update ARIA attribute
    hamburger.setAttribute('aria-expanded', isOpen);
}

function closeMobileMenu() {
    const hamburger = document.querySelector('.hamburger');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileOverlay = document.getElementById('mobile-overlay');
    const body = document.body;
    
    hamburger.classList.remove('active');
    mobileMenu.classList.remove('active');
    mobileOverlay.classList.remove('active');
    body.classList.remove('menu-open');
    
    hamburger.setAttribute('aria-expanded', false);
}

// Setup categories in mobile menu
function setupMobileCategories() {
    const mobileCategories = document.querySelector('.mobile-categories');
    const categories = document.querySelectorAll('.category-btn');
    
    mobileCategories.innerHTML = '';
    
    categories.forEach(categoryBtn => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.textContent = categoryBtn.textContent;
        button.dataset.category = categoryBtn.dataset.category;
        
        if (categoryBtn.classList.contains('active')) {
            button.classList.add('active');
        }
        
        button.addEventListener('click', () => {
            const category = button.dataset.category;
            filterByCategory(category);
            updateActiveCategoryButton(categoryBtn);
            
            // Update mobile categories active state
            document.querySelectorAll('.mobile-categories button').forEach(btn => {
                btn.classList.remove('active');
            });
            button.classList.add('active');
        });
        
        li.appendChild(button);
        mobileCategories.appendChild(li);
    });
}

// ============================================
// CATEGORY FILTERING
// ============================================
function filterByCategory(category) {
    currentCategory = category;
    currentPage = 1;
    
    if (category === 'todos') {
        filteredProducts = [...allProducts];
    } else {
        filteredProducts = allProducts.filter(product => 
            product.categoria === category
        );
    }
    
    // Update category title
    const categoryTitle = document.getElementById('category-title');
    const categoryBtn = document.querySelector(`.category-btn[data-category="${category}"]`);
    categoryTitle.textContent = categoryBtn ? categoryBtn.textContent : 'Productos';
    
    // Clear search input
    document.getElementById('search-input').value = '';
    
    renderProducts();
    renderPagination();
}

function updateActiveCategoryButton(activeBtn) {
    // Update sidebar buttons
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    activeBtn.classList.add('active');
    
    // Update mobile categories
    document.querySelectorAll('.mobile-categories button').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.category === activeBtn.dataset.category) {
            btn.classList.add('active');
        }
    });
}

// ============================================
// VIEW SWITCHING
// ============================================
function changeView(view) {
    currentView = view;
    const grid = document.getElementById('products-grid');
    
    // Remove all view classes
    grid.classList.remove('view-list', 'view-grid-medium', 'view-grid-large');
    
    // Add new view class
    grid.classList.add(`view-${view}`);
}

function updateActiveViewButton(activeBtn) {
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    activeBtn.classList.add('active');
}

// ============================================
// SEARCH FUNCTIONALITY
// ============================================
function handleSearch(event) {
    const searchTerm = event.target.value.toLowerCase().trim();
    currentPage = 1;
    
    if (searchTerm === '') {
        // Reset to category filter if search is empty
        if (currentCategory === 'todos') {
            filteredProducts = [...allProducts];
        } else {
            filteredProducts = allProducts.filter(product => 
                product.categoria === currentCategory
            );
        }
    } else {
        // Search within current category
        const baseProducts = currentCategory === 'todos' 
            ? allProducts 
            : allProducts.filter(p => p.categoria === currentCategory);
        
        filteredProducts = baseProducts.filter(product =>
            product.nombre.toLowerCase().includes(searchTerm) ||
            product.descripcion.toLowerCase().includes(searchTerm)
        );
    }
    
    renderProducts();
    renderPagination();
}

// Debounce function to limit search calls
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ============================================
// RENDER PRODUCTS
// ============================================
function renderProducts() {
    const grid = document.getElementById('products-grid');
    const noResults = document.getElementById('no-results');
    
    if (filteredProducts.length === 0) {
        grid.style.display = 'none';
        noResults.style.display = 'block';
        return;
    }
    
    grid.style.display = 'grid';
    noResults.style.display = 'none';
    
    // Calculate pagination
    const startIndex = (currentPage - 1) * productsPerPage;
    const endIndex = startIndex + productsPerPage;
    const productsToShow = filteredProducts.slice(startIndex, endIndex);
    
    // Render products
    grid.innerHTML = productsToShow.map(product => createProductCard(product)).join('');
    
    // Add event listeners to action buttons
    addProductEventListeners();
}

function createProductCard(product) {
    const badge = product.oferta 
        ? '<span class="product-badge">Oferta</span>' 
        : '';
    
    return `
        <article class="product-card" data-product-id="${product.id}">
            ${badge}
            <img src="${product.imagen}" 
                 alt="${product.nombre}" 
                 class="product-image"
                 loading="lazy">
            <div class="product-info">
                <h3 class="product-name">${product.nombre}</h3>
                <p class="product-description">${product.descripcion}</p>
                <p class="product-units">${product.unidades}</p>
                <p class="product-price">$ ${formatPrice(product.precio)}</p>
            </div>
        </article>
    `;
}
/* botones de carrito y favorito para la tarjeta de producto formada arriba
<div class="product-actions">
                    <button class="action-btn btn-cart" data-id="${product.id}">
                        <i class="fas fa-shopping-cart"></i>
                        Agregar
                    </button>
                    <button class="action-btn btn-favorite" data-id="${product.id}">
                        <i class="far fa-heart"></i>
                    </button>
                </div>*/
function formatPrice(price) {
    return price.toLocaleString('es-AR');
}

function addProductEventListeners() {
    // Cart buttons
    document.querySelectorAll('.btn-cart').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const productId = parseInt(btn.dataset.id);
            addToCart(productId);
        });
    });
    
    // Favorite buttons
    document.querySelectorAll('.btn-favorite').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavorite(btn);
        });
    });
}

function addToCart(productId) {
    const product = allProducts.find(p => p.id === productId);
    console.log('Added to cart:', product);
    
    // Show visual feedback
    showNotification(`${product.nombre} agregado al carrito`);
}

function toggleFavorite(btn) {
    const icon = btn.querySelector('i');
    const isFavorited = icon.classList.contains('fas');
    
    if (isFavorited) {
        icon.classList.remove('fas');
        icon.classList.add('far');
    } else {
        icon.classList.add('fas');
        icon.classList.remove('far');
    }
}

// ============================================
// PAGINATION
// ============================================
function renderPagination() {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    const paginationNumbers = document.getElementById('pagination-numbers');
    const prevBtn = document.querySelector('.pagination-prev');
    const nextBtn = document.querySelector('.pagination-next');
    
    // Hide pagination if only one page or no products
    const paginationContainer = document.getElementById('pagination');
    if (totalPages <= 1) {
        paginationContainer.style.display = 'none';
        return;
    }
    paginationContainer.style.display = 'flex';
    
    // Update prev/next buttons
    prevBtn.disabled = currentPage === 1;
    nextBtn.disabled = currentPage === totalPages;
    
    // Generate page numbers
    paginationNumbers.innerHTML = generatePageNumbers(currentPage, totalPages);
    
    // Add event listeners
    prevBtn.onclick = () => goToPage(currentPage - 1);
    nextBtn.onclick = () => goToPage(currentPage + 1);
    
    document.querySelectorAll('.page-number').forEach(btn => {
        btn.addEventListener('click', () => {
            const page = parseInt(btn.dataset.page);
            goToPage(page);
        });
    });
}

function generatePageNumbers(current, total) {
    let pages = [];
    
    // Always show first page
    pages.push(1);
    
    // Calculate range around current page
    const rangeStart = Math.max(2, current - 1);
    const rangeEnd = Math.min(total - 1, current + 1);
    
    // Add ellipsis after first page if needed
    if (rangeStart > 2) {
        pages.push('...');
    }
    
    // Add pages around current
    for (let i = rangeStart; i <= rangeEnd; i++) {
        pages.push(i);
    }
    
    // Add ellipsis before last page if needed
    if (rangeEnd < total - 1) {
        pages.push('...');
    }
    
    // Always show last page if more than one page
    if (total > 1) {
        pages.push(total);
    }
    
    return pages.map(page => {
        if (page === '...') {
            return '<span class="page-ellipsis">...</span>';
        }
        const activeClass = page === current ? 'active' : '';
        return `<button class="page-number ${activeClass}" data-page="${page}">${page}</button>`;
    }).join('');
}

function goToPage(page) {
    const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
    
    if (page < 1 || page > totalPages) return;
    
    currentPage = page;
    renderProducts();
    renderPagination();
    
    // Smooth scroll to top of products section
    document.getElementById('productos').scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
    });
}

// ============================================
// CONTACT FORM
// ============================================
function handleContactSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const data = Object.fromEntries(formData);
    
    console.log('Contact form submitted:', data);
    
    showNotification('¡Gracias por tu mensaje! Te responderemos pronto.');
    event.target.reset();
}

// ============================================
// NOTIFICATIONS
// ============================================
function showNotification(message) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        bottom: 80px;
        right: 20px;
        background-color: #38b2ac;
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function showError(message) {
    const grid = document.getElementById('products-grid');
    grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #e53e3e;">
            <i class="fas fa-exclamation-triangle" style="font-size: 3rem; margin-bottom: 1rem;"></i>
            <p style="font-size: 1.2rem;">${message}</p>
        </div>
    `;
}

// Add animations to styles
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
