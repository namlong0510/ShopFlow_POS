import { AppError } from '../utils/app-error';
import { CategoryRepository } from '../repositories/category.repository';

export class CategoryService {
    private repo = new CategoryRepository();

    getAll() {
        return this.repo.findAll();
    }

    create(name: string, description?: string) {
        if (!name || !name.trim()) throw new AppError(400, 'Tên danh mục là bắt buộc');
        return this.repo.create(name.trim(), (description || '').trim());
    }
}
