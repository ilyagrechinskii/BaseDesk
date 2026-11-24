import { brand, icon } from '../../components/ui.js';
import { sections as sectionCatalog } from './sections.js';

export function mountHomePage(root, { data, createOrganization, onCreated, onBack } = {}) {
    const draft = { name: '', description: '', logo: null };
    const controller = new AbortController();
    const sections = Object.entries(sectionCatalog).map(([id, section]) => ({
        ...section, id, icon: icon(id), selected: id !== 'warehouse',
    }));

    for (const section of sections) {
        const supplied = data?.sections?.find(item => (item.key ?? item.id) === section.id);
        if (typeof supplied?.selected === 'boolean') section.selected = supplied.selected;
    }
    let pending = false;

    const renderSteps = (activeStep) => `
        <div class="base-logo-header">${brand}</div>
        <header class="base-steps">
            <!-- Для первого шага: если activeStep > 1, добавляем класс --completed -->
            <div class="base-step ${activeStep >= 1 ? 'base-step--active' : ''} ${activeStep > 1 ? 'base-step--completed' : ''}">
                <div class="base-step__circle">${activeStep > 1 ? '✓' : '1'}</div>
                <span class="base-step__label">Организация</span>
            </div>
            <div class="base-step__line"></div>
            <div class="base-step ${activeStep >= 2 ? 'base-step--active' : ''}">
                <div class="base-step__circle">2</div>
                <span class="base-step__label">Разделы</span>
            </div>
        </header>
    `;

    const renderStep1 = () => {
        root.innerHTML = `
            <div class="base-home-container">
                ${renderSteps(1)}

                <div class="base-title">
                    <h1>Создайте свою организацию</h1>
                    <p>Начните с основной информации. Остальные настройки можно изменить позже.</p>
                </div>

                <form class="base-form" id="organization-form" novalidate>
                    <div class="base-form-group">
                        <label for="organization-name">Название организации</label>
                        <div class="base-input-wrapper">
                            <svg class="base-input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                            <input id="organization-name" name="organizationName" type="text" placeholder="Например, Студия Вектор" class="base-input" required maxlength="120" aria-describedby="organization-name-hint organization-name-error">
                        </div>
                        <span class="base-hint" id="organization-name-hint">Это название будет отображаться в вашем рабочем пространстве.</span>
                        <span class="base-hint base-error" id="organization-name-error" role="alert" hidden></span>
                    </div>

                    <div class="base-form-group">
                        <label for="organization-description">Описание организации (необязательно)</label>
                        <div class="base-input-wrapper base-textarea-wrapper">
                            <svg class="base-input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
                            <textarea id="organization-description" name="organizationDescription" maxlength="1000" placeholder="Кратко расскажите о вашей деятельности" class="base-textarea"></textarea>
                        </div>
                    </div>

                    <div class="base-form-group">
                        <label>Логотип организации (необязательно)</label>
                        <div class="base-upload-row">
                            <input id="organization-logo" class="bd-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Загрузить логотип">
                            <button type="button" class="bd-button" id="remove-logo" hidden>Убрать</button>
                        </div>
                        <span class="base-hint" id="logo-status" role="status"></span>

                    </div>
                </form>

                <div class="base-actions">
                    <button class="btn btn--secondary" type="button" id="back-to-login" ${onBack ? '' : 'disabled'}>Назад</button>
                    <button class="btn btn--primary" id="btn-next" type="submit" form="organization-form">Продолжить</button>
                </div>
            </div>
        `;

        const nameInput = root.querySelector('#organization-name');
        const descriptionInput = root.querySelector('#organization-description');
        const error = root.querySelector('#organization-name-error');
        const fileInput = root.querySelector('#organization-logo');
        const logoStatus = root.querySelector('#logo-status');
        const removeLogo = root.querySelector('#remove-logo');
        const next = root.querySelector('#btn-next');
        let reading = false;
        function updateLogo() {
            removeLogo.hidden = !draft.logo;
            logoStatus.textContent = draft.logo ? 'Логотип выбран.' : '';
        }
        updateLogo();
        removeLogo.onclick = () => {
            draft.logo = null;
            fileInput.value = '';
            updateLogo();
        };
        fileInput.onchange = () => {
            const file = fileInput.files[0];
            if (!file) return;
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 262144 || file.size === 0) {
                logoStatus.textContent = 'Выберите PNG, JPEG или WebP размером до 256 КБ.';
                fileInput.value = '';
                return;
            }
            const reader = new FileReader();
            reading = true;
            fileInput.disabled = removeLogo.disabled = next.disabled = true;
            reader.onload = () => {
                draft.logo = reader.result;
                updateLogo();
            };
            reader.onerror = () => {
                logoStatus.textContent = 'Не удалось прочитать файл.';
                fileInput.value = '';
            };
            reader.onloadend = () => {
                reading = false;
                fileInput.disabled = removeLogo.disabled = next.disabled = false;
            };
            reader.readAsDataURL(file);
        };
        root.querySelector('#back-to-login').onclick = () => onBack?.();

        nameInput.value = draft.name;
        descriptionInput.value = draft.description;

        nameInput.addEventListener('input', () => {
            draft.name = nameInput.value;
            nameInput.removeAttribute('aria-invalid');
            error.hidden = true;
            error.textContent = '';
        });
        descriptionInput.addEventListener('input', () => {
            draft.description = descriptionInput.value;
        });
        root.querySelector('#organization-form').addEventListener('submit', (event) => {
            event.preventDefault();
            if (reading) return;
            const name = nameInput.value.trim();
            if (!name || name.length > 120) {
                error.textContent = !name ? 'Введите название организации.' : 'Название должно содержать не более 120 символов.';
                error.hidden = false;
                nameInput.setAttribute('aria-invalid', 'true');
                nameInput.focus();
                return;
            }
            draft.name = name;
            draft.description = descriptionInput.value;
            renderStep2();
            root.querySelector('#btn-back').focus();
        });
    };

    const renderStep2 = () => {
        root.innerHTML = `
            <div class="base-home-container">
                ${renderSteps(2)}

                <div class="base-title">
                    <h1>Настройте рабочее пространство</h1>
                    <p>Выберите разделы, которые нужны вашей организации. Вы сможете добавить другие позже.</p>
                </div>

                <div class="base-cards">
                    ${sections.map(sec => `
                        <label class="base-card ${sec.selected ? 'base-card--selected' : ''}">
                            <input type="checkbox" data-section="${sec.id}" aria-label="${sec.title}" ${sec.selected ? 'checked' : ''}>
                            <div class="base-card__icon-wrapper">
                                <div class="base-card__icon">${sec.icon}</div>
                            </div>
                            <div class="base-card__content">
                                <h3>${sec.title}</h3>
                                <p>${sec.desc}</p>
                            </div>
                            <div class="base-card__check">✓</div>
                        </label>
                    `).join('')}
                </div>

                <p class="base-hint" id="creation-result" role="status" hidden></p>
                <div class="base-actions">
                    <button class="btn btn--secondary" id="btn-back">Назад</button>
                    <button class="btn btn--primary" id="btn-create" type="button">Создать организацию</button>
                </div>
            </div>
        `;

        root.querySelectorAll('.base-card').forEach(card => {
            const checkbox = card.querySelector('input');
            checkbox.addEventListener('change', () => {
                sections.find(section => section.id === checkbox.dataset.section).selected = checkbox.checked;
                card.classList.toggle('base-card--selected', checkbox.checked);
            });
        });

        const create = root.querySelector('#btn-create');
        const controls = [...root.querySelectorAll('#btn-create, #btn-back, .base-card input')];
        const message = root.querySelector('#creation-result');
        create.addEventListener('click', async () => {
            if (pending || !createOrganization) return;
            pending = true;
            controls.forEach(control => { control.disabled = true; });
            create.textContent = 'Создаём…';
            message.hidden = true;
            message.classList.remove('base-error');
            try {
                const result = await createOrganization({
                    name: draft.name,
                    description: draft.description,
                    logo: draft.logo,
                    sectionKeys: sections.filter(section => section.selected).map(section => section.id),
                }, controller.signal);
                if (controller.signal.aborted) return;
                if (onCreated) onCreated(result);
                else {
                    message.textContent = 'Организация «' + result.organization.name + '» создана.';
                    message.hidden = false;
                }
            } catch (error) {
                if (controller.signal.aborted) return;
                message.textContent = error.message;
                message.classList.add('base-error');
                message.hidden = false;
            } finally {
                pending = false;
                controls.forEach(control => { control.disabled = false; });
                create.textContent = 'Создать организацию';
            }
        });

        root.querySelector('#btn-back').addEventListener('click', () => {
            renderStep1();
            root.querySelector('#organization-name').focus();
        });
    };

    renderStep1();

    return () => {
        controller.abort();
        root.replaceChildren();
    };
}
