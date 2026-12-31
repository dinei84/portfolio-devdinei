import { banco } from '../banco';
import { criarBlog } from './service';

export const blog = criarBlog(banco);
